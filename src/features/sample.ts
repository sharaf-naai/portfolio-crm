import { Temporal } from "@js-temporal/polyfill";
import {
  employee,
  sampleViewer as me,
  type MembershipDTO,
} from "@/contracts/access";

const storageKey = "clientos.sample.v1";
const stages = ["NEW", "QUALIFIED", "PROPOSAL", "WON", "LOST"];
const collections = [
  "leads",
  "clients",
  "contacts",
  "activities",
  "appointments",
  "tasks",
] as const;
type Collection = (typeof collections)[number];
type Row = {
  id: string;
  createdAt: string;
  [field: string]: string | number | null;
};
type Store = Record<Collection, Row[]> & { memberships: MembershipDTO[] };
const time = (minutes = 0) =>
  new Date(Date.now() + minutes * 60000).toISOString();
function row(fields: Record<string, string | number | null>): Row {
  return { id: crypto.randomUUID(), createdAt: time(), ...fields };
}
function fixtures(): Store {
  const people = ["Alex Vale", "Iris Lane", "Leo Cove", "Sam Verne"].map(
    (name, i) => ({
      id: i ? name.split(" ")[0].toLowerCase() : me.id,
      name,
      email: i
        ? name.toLowerCase().replace(" ", ".") + "@studio.test"
        : me.email,
      grants: employee,
      role: i ? "EMPLOYEE" : "ADMIN",
      status: "ACTIVE",
      expiresAt: null,
    }),
  );
  const clients = [
    "Cedar Press",
    "Paper Moon",
    "Northline Coffee",
    "Stillwater",
  ].map((name, i) =>
    row({
      name,
      service: ["Brand strategy", "Packaging", "Photography", "Web design"][i],
      ownerId: people[i].id,
    }),
  );
  const leads = [
    "Kindred Goods",
    "Muse Editions",
    "Dune Ceramics",
    "Waxwing",
    "Grove House",
    "Lumen Audio",
    "Stillwater",
    "Rive Objects",
  ].map((company, i) =>
    row({
      company,
      createdAt: time(-60 * i),
      source: i % 2 ? "Referral" : "Website",
      ownerId: people[i % 4].id,
      service: [
        "Brand identity",
        "Digital campaign",
        "Art direction",
        "Web design",
      ][i % 4],
      stage: stages[[2, 0, 1, 2, 1, 0, 3, 4][i]],
      valueMinor: [
        840000, 320000, 610000, 525000, 440000, 900000, 720000, 260000,
      ][i],
      clientId: i === 6 ? clients[3].id : null,
      wonAt: i === 6 ? time(-5) : null,
      lostReason: i === 7 ? "Project postponed" : null,
    }),
  );
  const appointments = [
    "Creative review",
    "Campaign planning",
    "Print handoff",
    "Site walkthrough",
  ].map((title, i) =>
    row({
      title,
      clientId: clients[i].id,
      organizerId: people[i].id,
      startsAt: time(10 + 80 * i),
      endsAt: time(55 + 80 * i),
      status: "SCHEDULED",
    }),
  );
  const tasks = [
    "Approve the moodboard",
    "Send print proofs",
    "Review launch concepts",
    "Prepare creative brief",
    "Plan studio shoot",
  ].map((title, i) =>
    row({
      title,
      assigneeId: people[i % 4].id,
      clientId: clients[i % 4].id,
      dueAt: time(40 + 120 * i),
      priority: i ? "MEDIUM" : "HIGH",
      status: ["IN_PROGRESS", "TODO", "DONE", "DONE", "TODO"][i],
    }),
  );
  const contacts = ["Kit Lake", "June Bloom", "Ash River", "Remy Vale"].map(
    (name, i) =>
      row({
        name,
        email: name.split(" ")[0].toLowerCase() + "@example.test",
        clientId: clients[i].id,
      }),
  );
  const activities = clients.map((client, i) =>
    row({
      actorId: people[i].id,
      clientId: client.id,
      kind: "NOTE",
      text: [
        "Prepare print proofs for the editorial direction.",
        "Send the revised packaging dieline.",
        "Confirm the shoot location.",
        "Review the mobile layouts.",
      ][i],
    }),
  );
  return {
    memberships: people,
    clients,
    leads,
    appointments,
    tasks,
    contacts,
    activities,
  };
}

function boundary(value: string, zone: string) {
  return value.length === 10
    ? Temporal.PlainDate.from(value).toZonedDateTime(zone).epochMilliseconds
    : Date.parse(value);
}
function report(db: Store, query: URLSearchParams) {
  const zone = me.agency.timeZone;
  const month = Temporal.Now.plainDateISO(zone).with({ day: 1 });
  const from = boundary(query.get("from") || month.toString(), zone);
  const to = boundary(
    query.get("to") || month.add({ months: 1 }).toString(),
    zone,
  );
  const inside = (value: Row[string]) =>
    Date.parse(String(value)) >= from && Date.parse(String(value)) < to;
  const won = db.leads.filter((l) => inside(l.wonAt));
  const sum = (items: Row[]) =>
    items.reduce((n, item) => n + Number(item.valueMinor), 0);
  const pipeline = stages.map((stage) => {
    const items = db.leads.filter((l) => l.stage === stage);
    return { stage, count: items.length, valueMinor: sum(items) };
  });
  const tasks = db.tasks.filter((t) => inside(t.dueAt));
  const done = tasks.filter((t) => t.status === "DONE").length;
  const agenda = db.appointments
    .filter(
      (m) =>
        m.status === "SCHEDULED" &&
        inside(m.startsAt) &&
        Date.parse(String(m.startsAt)) >= Date.now(),
    )
    .sort(by("startsAt"));
  return {
    asOf: time(),
    from: new Date(from).toISOString(),
    to: new Date(to).toISOString(),
    pipeline,
    openLeads: pipeline.slice(0, 3).reduce((n, s) => n + s.count, 0),
    activeClients: db.clients.length,
    wonLeads: won.length,
    wonValueMinor: sum(won),
    taskCompletion: {
      done,
      total: tasks.length,
      ratio: tasks.length ? done / tasks.length : null,
    },
    upcomingMeetings: agenda.length,
    agenda: agenda.slice(0, 5),
    recentLeads: db.leads.slice(0, 5),
    dueTasks: tasks
      .filter((t) => t.status !== "DONE")
      .sort(by("dueAt"))
      .slice(0, 5),
  };
}
function by(key: string, desc = false) {
  return (a: Row, b: Row) => {
    const left = a[key],
      right = b[key];
    if (left == null || right == null)
      return Number(left == null) - Number(right == null);
    return (
      (desc ? -1 : 1) *
      String(left).localeCompare(String(right), "en", { numeric: true })
    );
  };
}

export function sampleRequest(path: string, method: string, input?: unknown) {
  const saved = localStorage.getItem(storageKey);
  const db: Store = saved ? JSON.parse(saved) : fixtures();
  const save = () => localStorage.setItem(storageKey, JSON.stringify(db));
  if (!saved) save();
  const [route, params] = path.split("?");
  const [resource, id, action] = route.split("/");
  const q = new URLSearchParams(params);
  const body = (input ?? {}) as Record<string, string | number | null>;
  const people = db.memberships.map((m) => ({ id: m.id, displayName: m.name }));
  if (resource === "assignees")
    return {
      items: people.filter((_, i) => db.memberships[i].status === "ACTIVE"),
      nextCursor: null,
    };
  if (resource === "memberships") {
    if (method === "GET") return db.memberships;
    const member = db.memberships.find((m) => m.id === id);
    if (!member || member.id === me.id || method !== "PATCH")
      throw Error("Account changes are unavailable in sample mode.");
    Object.assign(member, body);
    save();
    return member;
  }
  const person = (id: Row[string]) =>
    people.find((p) => p.id === id) ?? people[0];
  function present(item: Row) {
    const closed = item.stage === "WON" || item.stage === "LOST";
    const ended = item.organizerId && item.status !== "SCHEDULED";
    const allowedActions = ["archive"];
    if (!closed && !ended) allowedActions.push("edit");
    if (!ended) allowedActions.push("assign");
    if (item.stage && !closed) allowedActions.push("stage");
    if (item.stage === "PROPOSAL") allowedActions.push("convert");
    if (item.ownerId) allowedActions.push("note");
    return {
      ...item,
      allowedActions,
      owner: person(item.ownerId),
      actor: person(item.actorId),
      organizer: person(item.organizerId),
      assignee: person(item.assigneeId),
    };
  }
  if (resource === "dashboard" || resource === "reports") {
    const summary = report(db, q);
    return {
      ...summary,
      recentLeads: summary.recentLeads.map(present),
      agenda: summary.agenda.map(present),
      dueTasks: summary.dueTasks.map(present),
    };
  }
  const key = collections.find((k) => k === resource);
  if (!key) throw Error("Unavailable in sample mode.");
  const rows = db[key];
  if (method === "GET" && !id) {
    const from = boundary(q.get("from") || "", me.agency.timeZone),
      to = boundary(q.get("to") || "", me.agency.timeZone);
    const term = q.get("q")?.toLowerCase() || "";
    const filtered = rows
      .filter((r) => {
        for (const f of [
          "leadId",
          "clientId",
          "ownerId",
          "assigneeId",
          "stage",
          "status",
          "priority",
        ])
          if (q.get(f) && q.get(f) !== r[f]) return false;
        if (
          Date.parse(String(r.endsAt)) <= from ||
          Date.parse(String(r.startsAt)) >= to
        )
          return false;
        return (
          !term ||
          ["title", "name", "company", "source", "service", "email"].some((k) =>
            String(r[k] ?? "")
              .toLowerCase()
              .includes(term),
          )
        );
      })
      .sort(
        by(
          q.get("sort") || (key === "appointments" ? "startsAt" : "createdAt"),
          (q.get("direction") ?? (key === "appointments" ? "asc" : "desc")) ===
            "desc",
        ),
      );
    const offset = Number(q.get("cursor")),
      end = offset + Number(q.get("limit") || 25);
    return {
      items: filtered.slice(offset, end).map(present),
      nextCursor: filtered.length > end ? String(end) : null,
    };
  }
  const defaults = {
    clients: { ownerId: me.id },
    leads: { ownerId: me.id, stage: "NEW" },
    contacts: {},
    activities: { kind: "NOTE", actorId: me.id },
    tasks: { assigneeId: me.id, status: "TODO" },
    appointments: { organizerId: me.id, status: "SCHEDULED" },
  };
  const item = id ? rows.find((r) => r.id === id) : row(defaults[key]);
  if (!item) throw Error("Record not found.");
  if (method === "GET") return present(item);
  if (method === "DELETE") {
    if (key === "clients" || key === "leads") {
      const linked = (r: Row) =>
        r[key === "clients" ? "clientId" : "leadId"] === id;
      if (
        db.contacts.some(linked) ||
        db.appointments.some((r) => linked(r) && r.status === "SCHEDULED") ||
        db.tasks.some((r) => linked(r) && r.status !== "DONE")
      )
        throw Error("Resolve active linked records before archiving.");
    }
    rows.splice(rows.indexOf(item), 1);
  } else if (action === "convert") {
    let client = db.clients.find((c) => c.id === item.clientId);
    if (!client) {
      if (item.stage !== "PROPOSAL")
        throw Error("Only proposals can be converted.");
      client = row({
        name: item.company,
        service: item.service,
        ownerId: me.id,
      });
      db.clients.unshift(client);
      Object.assign(item, { stage: "WON", wonAt: time(), clientId: client.id });
      for (const link of [
        { leadId: id, clientId: null },
        { leadId: null, clientId: client.id },
      ])
        db.activities.unshift(
          row({
            ...link,
            kind: "CONVERSION",
            actorId: me.id,
            text: "Lead converted to client",
          }),
        );
      save();
    }
    return { lead: present(item), client: present(client) };
  } else {
    Object.assign(item, body, { updatedAt: time() });
    if (
      key === "appointments" &&
      item.status === "SCHEDULED" &&
      rows.some(
        (r) =>
          r.id !== id &&
          r.status === "SCHEDULED" &&
          r.organizerId === item.organizerId &&
          Date.parse(String(r.startsAt)) < Date.parse(String(item.endsAt)) &&
          Date.parse(String(r.endsAt)) > Date.parse(String(item.startsAt)),
      )
    )
      throw Error("That time is unavailable.");
    if (key === "contacts" && !item.email && !item.phone)
      throw Error("Enter an email or phone number.");
    if (action === "stage")
      db.activities.unshift(
        row({
          leadId: id,
          kind: "STAGE",
          actorId: me.id,
          text: "Moved to " + item.stage,
        }),
      );
    if (!id) rows.unshift(item);
  }
  save();
  return present(item);
}
