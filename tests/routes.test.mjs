import assert from "node:assert/strict";
import test from "node:test";
import pg from "pg";

const origin = process.env.BETTER_AUTH_URL;
assert.equal(origin, "http://127.0.0.1:3157");
async function login(email, password = process.env.DEMO_PASSWORD) {
  const response = await fetch(origin + "/api/auth/sign-in/email", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(response.status, 200, "Login failed");
  const cookie = response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return async (path, method = "GET", data, expected = 200) => {
    const res = await fetch(origin + "/api/" + path, {
      method,
      headers: { origin, cookie, "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    assert.equal(
      res.status,
      expected,
      method +
        " " +
        path +
        " " +
        (json.error?.message ?? "") +
        " status " +
        res.status,
    );
    return json.data;
  };
}

test("signed out and unknown routes", async () => {
  for (const path of [
    "/",
    "/leads",
    "/dashboard",
    "/clients",
    "/calendar",
    "/tasks",
    "/reports",
    "/settings",
  ]) {
    const res = await fetch(origin + path, { redirect: "manual" });
    assert.equal(res.status, 307, path);
    assert.equal(res.headers.get("location"), "/login");
  }
  assert.equal((await fetch(origin + "/api/me")).status, 401);
  assert.equal((await fetch(origin + "/missing-page")).status, 404);
});
test("seeded sessions, CRM persistence, lifecycle and access", async () => {
  const admin = await login("admin@studio.test"),
    employee = await login("employee@studio.test"),
    other = await login("admin@orbit.test");
  const me = await admin("me"),
    member = await employee("me");
  assert.equal(me.role, "ADMIN");
  const before = await admin("dashboard");
  assert.equal(before.openLeads, 6);
  assert.equal((await employee("dashboard")).openLeads, 3);
  await employee("memberships", "GET", undefined, 403);
  await employee(
    "memberships/invite",
    "POST",
    { email: "demo@example.test" },
    403,
  );
  await employee("reports", "GET", undefined, 403);
  await admin("memberships/" + me.id, "PATCH", { status: "INACTIVE" }, 409);
  const invitation = await admin(
    "memberships/invite",
    "POST",
    { email: "join@studio.test" },
    201,
  );
  const accept = {
    email: "join@studio.test",
    name: "Jo Rain",
    token: new URL(invitation.url).hash.slice(1),
    password: crypto.randomUUID(),
  };
  await admin("invitations/accept", "POST", accept);
  await admin("invitations/accept", "POST", accept, 400);
  await admin("memberships/" + member.id, "PATCH", {
    grants: { ...member.grants, reports: true },
  });
  assert.equal((await employee("reports")).openLeads, 3);
  await admin("memberships/" + member.id, "PATCH", { grants: member.grants });
  await employee("reports", "GET", undefined, 403);
  const lead = {
    company: "Rose & Ink",
    service: "Web",
    source: "Referral",
    valueMinor: 11100,
  };
  await admin("leads", "POST", { ...lead, agencyId: crypto.randomUUID() }, 400);
  const lost = await admin("leads", "POST", lead, 201);
  await admin("leads/" + lost.id + "/stage", "POST", { stage: "LOST" }, 400);
  await admin("leads/" + lost.id + "/stage", "POST", {
    stage: "LOST",
    lostReason: "Budget",
  });
  await admin("leads/" + lost.id + "/convert", "POST", {}, 409);
  await admin("leads/" + lost.id, "DELETE");
  const { id } = await employee("leads", "POST", lead, 201);
  await employee("leads/" + id, "PATCH", { ownerId: me.id }, 403);
  const stage = "leads/" + id + "/stage";
  await employee(stage, "POST", { stage: "PROPOSAL" }, 409);
  await employee(stage, "POST", { stage: "QUALIFIED" });
  await employee(stage, "POST", { stage: "PROPOSAL" });
  const convert = () => employee("leads/" + id + "/convert", "POST", {});
  const [a, b] = await Promise.all([convert(), convert()]);
  const clientId = a.client.id;
  assert.equal(clientId, b.client.id);
  assert.equal((await admin("clients?q=Rose")).items.length, 1);
  assert.equal(
    (await admin("reports")).activeClients,
    before.activeClients + 1,
  );
  const contact = await employee(
    "contacts",
    "POST",
    { clientId, name: "Lee", phone: "555-0100" },
    201,
  );
  await employee("contacts/" + contact.id, "PATCH", { name: "Lee Grove" });
  await employee("activities", "POST", { clientId, text: "Reviewed" }, 201);
  assert.equal(
    (await admin("activities?clientId=" + clientId)).items.length,
    2,
  );
  const task = await employee(
    "tasks",
    "POST",
    { title: "Brief", clientId },
    201,
  );
  const tasks = "tasks/" + task.id;
  assert.ok((await employee(tasks, "PATCH", { status: "DONE" })).completedAt);
  assert.equal(
    (await employee(tasks, "PATCH", { status: "TODO" })).completedAt,
    null,
  );
  const input = {
    title: "Planning",
    clientId,
    startsAt: "2035-06-15T11:00:00Z",
    endsAt: "2035-06-15T12:00:00Z",
  };
  const meeting = await employee("appointments", "POST", input, 201);
  await employee("appointments", "POST", input, 409);
  await employee("appointments/" + meeting.id, "PATCH", {
    startsAt: "2035-06-15T23:30:00Z",
    endsAt: "2035-06-16T00:30:00Z",
  });
  const calendar = await employee(
    "appointments?from=2035-06-16T00:00:00Z&to=2035-06-17T00:00:00Z",
  );
  assert.equal(calendar.items[0].id, meeting.id);
  await employee("appointments/" + meeting.id, "PATCH", {
    status: "CANCELLED",
  });
  const standalone = await admin("clients", "POST", { name: "Slate" }, 201);
  assert.equal(
    (await admin("clients/" + standalone.id, "PATCH", { name: "Slate Works" }))
      .name,
    "Slate Works",
  );
  await admin("clients/" + standalone.id, "DELETE");
  for (const [key, ref] of Object.entries({
    leads: id,
    clients: clientId,
    contacts: contact.id,
    tasks: task.id,
    appointments: meeting.id,
  })) {
    await other(key + "/" + ref, "GET", undefined, 404);
    await other(key + "/" + ref, "PATCH", { name: "No" }, 404);
    await other(key + "/" + ref, "DELETE", undefined, 404);
  }
  await other("tasks", "POST", { title: "No", clientId }, 404);
  await admin("clients/" + clientId, "DELETE", undefined, 409);
  await admin(tasks, "DELETE");
  await admin("contacts/" + contact.id, "DELETE");
  await admin("clients/" + clientId, "DELETE");
  await admin("clients/" + clientId, "GET", undefined, 404);
  await admin("memberships/" + member.id, "PATCH", { status: "INACTIVE" });
  await employee("dashboard", "GET", undefined, 401);
  await admin("memberships/" + member.id, "PATCH", { status: "ACTIVE" });
  const first = await admin("leads?limit=2");
  const second = await admin("leads?limit=2&cursor=" + first.nextCursor);
  assert.equal(
    new Set([...first.items, ...second.items].map((r) => r.id)).size,
    4,
  );
  const otherMe = await other("me");
  await admin("workspace", "POST", { membershipId: otherMe.id }, 403);
  const connectionString = process.env.DATABASE_URL;
  assert.equal(new URL(connectionString).pathname, "/clientos_test");
  const db = new pg.Client({ connectionString });
  await db.connect();
  try {
    const audit = await db.query(
      'SELECT action FROM "AuditEvent" WHERE "targetId"=$1',
      [id],
    );
    assert.equal(
      audit.rows.filter((row) => row.action === "CONVERT").length,
      1,
    );
    const empty = crypto.randomUUID(),
      membershipId = crypto.randomUUID();
    await db.query(
      `INSERT INTO "Agency" (id,name,"timeZone","updatedAt") VALUES ($1,'Empty','UTC',now())`,
      [empty],
    );
    await db.query(
      `INSERT INTO "Membership" (id,"agencyId","userId",email,status,role,grants,"updatedAt")
      SELECT $1,$2,"userId",email,status,role,grants,now() FROM "Membership" WHERE id=$3`,
      [membershipId, empty, otherMe.id],
    );
    await other("workspace", "POST", { membershipId });
    const noData = await other("reports");
    assert.equal(noData.activeClients, 0);
    assert.equal(noData.openLeads, 0);
    assert.equal(noData.taskCompletion.ratio, null);
    await db.query(
      'UPDATE "Session" SET "expiresAt"=now() WHERE "membershipId"=$1',
      [membershipId],
    );
    await other("me", "GET", undefined, 401);
  } finally {
    await db.end();
  }
});
