import type {
  Activity,
  Appointment,
  Client,
  Contact,
  Lead,
  Task,
} from "@prisma/client";
import { Temporal } from "@js-temporal/polyfill";
import { z } from "zod";
import { audit, canReport, fail, rights, type Actor, type Tx } from "./core";

import { modules, type Module } from "@/contracts/access";
type Row = Lead | Client | Task | Appointment | Contact | Activity;
const ownerKey = {
  leads: "ownerId",
  clients: "ownerId",
  tasks: "assigneeId",
  appointments: "organizerId",
} as const;
const uuid = z.uuid();
const name = z.string().trim().min(1).max(160);
const note = z.string().trim().min(1).max(4000);
const email = z.email().max(254).nullish();
const instant = z.iso.datetime({ offset: true }).pipe(z.coerce.date());
const boundary = z.union([z.iso.date(), instant]);
const range = z.strictObject({
  from: boundary.optional(),
  to: boundary.optional(),
});
const stages = ["NEW", "QUALIFIED", "PROPOSAL", "WON", "LOST"] as const;
const priority = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);
const taskStatus = z.enum(["TODO", "IN_PROGRESS", "DONE"]);
const meetingStatus = z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"]);
const parent = { leadId: uuid.nullish(), clientId: uuid.nullish() };
const leadInput = z.strictObject({
  ownerId: uuid.optional(),
  company: name,
  service: name,
  source: name,
  email,
  valueMinor: z.int().min(0).max(2147483647),
});
const clientInput = z.strictObject({
  ownerId: uuid.optional(),
  name,
  service: name.nullish(),
});
const contactInput = z.strictObject({
  clientId: uuid,
  name,
  email,
  phone: name.nullish(),
});
const taskInput = z.strictObject({
  ...parent,
  title: name,
  assigneeId: uuid.optional(),
  dueAt: instant.nullish(),
  priority: priority.optional(),
});
const appointmentInput = z.strictObject({
  ...parent,
  title: name,
  organizerId: uuid.optional(),
  startsAt: instant,
  endsAt: instant,
});
const filters = {
  leads: z.strictObject({
    ownerId: uuid.optional(),
    stage: z.enum(stages).optional(),
    clientId: uuid.optional(),
  }),
  clients: z.strictObject({ ownerId: uuid.optional() }),
  tasks: z.strictObject({
    ...parent,
    assigneeId: uuid.optional(),
    status: taskStatus.optional(),
    priority: priority.optional(),
  }),
  appointments: z.strictObject({
    ...parent,
    organizerId: uuid.optional(),
    status: meetingStatus.optional(),
  }),
  contacts: z.strictObject({ clientId: uuid.optional() }),
  activities: z.strictObject(parent),
};
const sorts = {
  leads: ["company", "valueMinor"],
  clients: ["name"],
  tasks: ["dueAt"],
  appointments: ["startsAt"],
  contacts: ["name"],
  activities: [],
};
type Resource = keyof typeof filters;
const search = {
  leads: ["company", "service", "source", "email"],
  clients: ["name", "service"],
  tasks: ["title"],
  appointments: ["title"],
  contacts: ["name", "phone", "email"],
  activities: ["text"],
};
const pagination = range
  .extend({
    q: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().max(1500).optional(),
    sort: z.string().optional(),
    direction: z.enum(["asc", "desc"]).optional(),
  })
  .loose();

function date(value: string | Date, timeZone: string) {
  if (value instanceof Date) return value;
  return new Date(
    Temporal.PlainDate.from(value).toZonedDateTime(timeZone).epochMilliseconds,
  );
}
function windowOf(query: z.infer<typeof range>, zone: string) {
  const from = query.from && date(query.from, zone);
  const to = query.to && date(query.to, zone);
  if (from && to && from >= to) fail(400, "End must be after start.");
  return { from, to };
}

function scope(a: Actor, mod: Module) {
  const level = rights(a, mod).read;
  const base = { agencyId: a.agencyId, deletedAt: null };
  if (level === "NONE") return { ...base, id: { in: [] as string[] } };
  return level === "OWN" ? { ...base, [ownerKey[mod]]: a.id } : base;
}
function requireRead(a: Actor, mod: Module) {
  if (rights(a, mod).read === "NONE") fail(403, "Access denied.");
}
function editable(a: Actor, mod: Module, owner: string) {
  const { edit } = rights(a, mod);
  return edit === "ALL" || (edit === "OWN" && owner === a.id);
}
function missing(): never {
  return fail(404, "Record not found.");
}
function deny(): never {
  return fail(403, "Access denied.");
}
function invalid(): never {
  return fail(400, "Invalid request.");
}
function conflict(): never {
  return fail(409, "This change conflicts with the current record.");
}
type Link = { leadId?: string | null; clientId?: string | null };

async function linked(tx: Tx, a: Actor, link: Link, write = false) {
  if (Boolean(link.leadId) === Boolean(link.clientId)) invalid();
  const row = link.leadId
    ? await tx.lead.findFirst({
        where: { AND: [scope(a, "leads"), { id: link.leadId }] },
      })
    : link.clientId &&
      (await tx.client.findFirst({
        where: { AND: [scope(a, "clients"), { id: link.clientId }] },
      }));
  if (!row) missing();
  if (write && !editable(a, link.leadId ? "leads" : "clients", row.ownerId))
    deny();
  return row;
}

async function members(tx: Tx, a: Actor, mod: Module, id?: string) {
  const rows = await tx.membership.findMany({
    where: { agencyId: a.agencyId, status: "ACTIVE", id },
    include: { user: { select: { name: true } } },
  });
  return rows
    .filter((m) => m.user && rights(m, mod).read !== "NONE")
    .map((m) => ({ id: m.id, displayName: m.user!.name }));
}
async function assignment(
  tx: Tx,
  a: Actor,
  mod: Module,
  requested?: string,
  current?: string,
) {
  const id = requested ?? current ?? a.id;
  if (current === id) return id;
  if ((current || id !== a.id) && !rights(a, mod).assign) deny();
  if (!(await members(tx, a, mod, id)).length) missing();
  return id;
}

// Batch the related-record checks before projecting IDs into public responses.
async function project(tx: Tx, a: Actor, rows: Row[]) {
  const people = new Set<string>(),
    clients = new Set<string>(),
    leads = new Set<string>();
  for (const row of rows) {
    if ("ownerId" in row) people.add(row.ownerId);
    if ("organizerId" in row) people.add(row.organizerId);
    if ("assigneeId" in row) people.add(row.assigneeId);
    if ("actorId" in row) people.add(row.actorId);
    if ("clientId" in row && row.clientId) clients.add(row.clientId);
    if ("leadId" in row && row.leadId) leads.add(row.leadId);
  }
  const agencyId = a.agencyId;
  const names = new Map(
    (people.size
      ? await tx.membership.findMany({
          where: { agencyId, id: { in: [...people] } },
          select: { id: true, user: { select: { name: true } } },
        })
      : []
    ).map((m) => [
      m.id,
      { id: m.id, displayName: m.user?.name ?? "Former member" },
    ]),
  );
  const clientRows = clients.size
    ? await tx.client.findMany({
        where: { AND: [scope(a, "clients"), { id: { in: [...clients] } }] },
        select: { id: true, ownerId: true },
      })
    : [];
  const leadRows = leads.size
    ? await tx.lead.findMany({
        where: { AND: [scope(a, "leads"), { id: { in: [...leads] } }] },
        select: { id: true },
      })
    : [];
  return rows.map((r) => {
    const allowedActions: string[] = [];
    const base = { id: r.id, createdAt: r.createdAt, allowedActions };
    const client =
      "clientId" in r && clientRows.find((c) => c.id === r.clientId);
    const clientId = client ? client.id : null;
    const leadId =
      "leadId" in r && leadRows.some((l) => l.id === r.leadId)
        ? r.leadId
        : null;
    if ("actorId" in r)
      return {
        ...base,
        leadId,
        clientId,
        actorId: r.actorId,
        actor: names.get(r.actorId),
        kind: r.kind,
        text: r.text,
      };
    const record = { ...base, updatedAt: r.updatedAt };
    const mod =
      "stage" in r
        ? "leads"
        : "organizerId" in r
          ? "appointments"
          : "assigneeId" in r
            ? "tasks"
            : "clients";
    const own =
      "ownerId" in r
        ? r.ownerId
        : "organizerId" in r
          ? r.organizerId
          : "assigneeId" in r
            ? r.assigneeId
            : client && client.ownerId;
    const flags = rights(a, mod);
    if (own && editable(a, mod, own)) {
      const closed = "stage" in r && ["WON", "LOST"].includes(r.stage);
      const ended = "organizerId" in r && r.status !== "SCHEDULED";
      if (!closed && !ended) allowedActions.push("edit");
      if (flags.archive) allowedActions.push("archive");
      if (flags.assign && !ended && !("phone" in r))
        allowedActions.push("assign");
      if ("ownerId" in r) allowedActions.push("note");
      if ("stage" in r && !closed) {
        allowedActions.push("stage");
        if (
          r.stage === "PROPOSAL" &&
          flags.convert &&
          rights(a, "clients").create
        )
          allowedActions.push("convert");
      }
    }
    if ("ownerId" in r) {
      const owned = {
        ...record,
        ownerId: r.ownerId,
        owner: names.get(r.ownerId),
        service: r.service,
      };
      if ("stage" in r)
        return {
          ...owned,
          company: r.company,
          stage: r.stage,
          email: r.email,
          clientId,
          source: r.source,
          valueMinor: r.valueMinor,
          lostReason: r.lostReason,
          wonAt: r.wonAt,
        };
      return { ...owned, name: r.name };
    }
    if ("phone" in r)
      return {
        ...record,
        clientId,
        name: r.name,
        email: r.email,
        phone: r.phone,
      };
    const common = {
      ...record,
      leadId,
      clientId,
      title: r.title,
      status: r.status,
    };
    if ("assigneeId" in r)
      return {
        ...common,
        assigneeId: r.assigneeId,
        assignee: names.get(r.assigneeId),
        dueAt: r.dueAt,
        priority: r.priority,
        completedAt: r.completedAt,
      };
    return {
      ...common,
      organizerId: r.organizerId,
      organizer: names.get(r.organizerId),
      startsAt: r.startsAt,
      endsAt: r.endsAt,
    };
  });
}

function after(cursor: string, sort: string, direction: string) {
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(cursor, "base64url").toString());
  } catch {
    return invalid();
  }
  const type =
    sort === "valueMinor" ? z.int() : sort.endsWith("At") ? instant : name;
  const { id, value } = z
    .strictObject({
      id: uuid,
      value: sort === "dueAt" ? type.nullable() : type,
    })
    .parse(decoded);
  const cmp = direction === "desc" ? "lt" : "gt";
  const same = { [sort]: value, id: { [cmp]: id } };
  if (value === null) return same;
  return {
    OR: [
      same,
      { [sort]: { [cmp]: value } },
      ...(sort === "dueAt" ? [{ dueAt: null }] : []),
    ],
  };
}

async function list(
  tx: Tx,
  a: Actor,
  key: Resource,
  query: unknown,
  id?: string,
) {
  const { sort, direction, limit, q, cursor, from, to, ...rest } =
    pagination.parse(query);
  const filter = filters[key].parse(rest);
  const field = sort ?? (key === "appointments" ? "startsAt" : "createdAt");
  if (field !== "createdAt" && !(sorts[key] as string[]).includes(field))
    invalid();
  const dir = direction ?? (key === "appointments" ? "asc" : "desc");
  const where: object[] = [filter];
  if (id) where.push({ id });
  if (
    ("clientId" in filter && filter.clientId) ||
    ("leadId" in filter && filter.leadId) ||
    key === "activities"
  ) {
    await linked(tx, a, filter as Link);
  }
  if (q)
    where.push({
      OR: search[key].map((k) => ({
        [k]: { contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" },
      })),
    });
  if (cursor) where.push(after(cursor, field, dir));
  if (from || to) {
    const { from: gte, to: lt } = windowOf({ from, to }, a.agency.timeZone);
    if (key === "appointments") {
      if (gte) where.push({ endsAt: { gt: gte } });
      if (lt) where.push({ startsAt: { lt } });
    } else
      where.push({ [key === "tasks" ? "dueAt" : "createdAt"]: { gte, lt } });
  }
  const orderBy = [
    { [field]: field === "dueAt" ? { sort: dir, nulls: "last" } : dir },
    { id: dir },
  ];
  const args = { where: { AND: where }, take: limit + 1, orderBy };
  let rows: Row[];
  switch (key) {
    case "activities":
      where.push({ agencyId: a.agencyId });
      rows = await tx.activity.findMany(args);
      break;
    case "contacts":
      requireRead(a, "clients");
      where.push({
        agencyId: a.agencyId,
        deletedAt: null,
        client: scope(a, "clients"),
      });
      rows = await tx.contact.findMany(args);
      break;
    default:
      requireRead(a, key);
      where.push(scope(a, key));
      switch (key) {
        case "leads":
          rows = await tx.lead.findMany(args);
          break;
        case "clients":
          rows = await tx.client.findMany(args);
          break;
        case "tasks":
          rows = await tx.task.findMany(args);
          break;
        case "appointments":
          rows = await tx.appointment.findMany(args);
          break;
      }
  }
  if (id) return rows[0] ? (await project(tx, a, rows))[0] : missing();
  const last = rows[limit - 1];
  const nextCursor =
    rows.length > limit
      ? Buffer.from(
          JSON.stringify({ id: last.id, value: Reflect.get(last, field) }),
        ).toString("base64url")
      : null;
  return { items: await project(tx, a, rows.slice(0, limit)), nextCursor };
}

async function metrics(tx: Tx, a: Actor, query: unknown, dashboard: boolean) {
  if (!dashboard && !canReport(a)) deny();
  const zone = a.agency.timeZone;
  const asOf = new Date();
  const month = Temporal.Instant.fromEpochMilliseconds(asOf.getTime())
    .toZonedDateTimeISO(zone)
    .toPlainDate()
    .with({ day: 1 });
  const {
    from = date(month.toString(), zone),
    to = date(month.add({ months: 1 }).toString(), zone),
  } = windowOf(range.parse(query), zone);
  if (from >= to) invalid();
  const result: Record<string, unknown> = { asOf, from, to };
  if (rights(a, "leads").read !== "NONE") {
    const where = scope(a, "leads");
    const groups = await tx.lead.groupBy({
      by: ["stage"],
      where,
      _count: true,
      _sum: { valueMinor: true },
    });
    const pipeline = stages.map((stage) => {
      const g = groups.find((row) => row.stage === stage);
      return {
        stage,
        count: g ? g._count : 0,
        valueMinor: g ? (g._sum.valueMinor ?? 0) : 0,
      };
    });
    const won = await tx.lead.aggregate({
      where: { ...where, wonAt: { gte: from, lt: to } },
      _sum: { valueMinor: true },
      _count: true,
    });
    result.pipeline = pipeline;
    result.openLeads = pipeline
      .slice(0, 3)
      .reduce((n, row) => n + row.count, 0);
    result.wonLeads = won._count;
    result.wonValueMinor = won._sum.valueMinor ?? 0;
    if (
      !Number.isSafeInteger(result.wonValueMinor) ||
      pipeline.some((p) => !Number.isSafeInteger(p.valueMinor))
    )
      conflict();
    if (dashboard)
      result.recentLeads = await project(
        tx,
        a,
        await tx.lead.findMany({
          where,
          orderBy: { createdAt: "desc" },
          take: 5,
        }),
      );
  }
  if (rights(a, "clients").read !== "NONE")
    result.activeClients = await tx.client.count({
      where: scope(a, "clients"),
    });
  if (rights(a, "appointments").read !== "NONE") {
    const where = {
      ...scope(a, "appointments"),
      status: "SCHEDULED",
      startsAt: { gte: asOf > from ? asOf : from, lt: to },
    };
    result.upcomingMeetings = await tx.appointment.count({ where });
    if (dashboard)
      result.agenda = await project(
        tx,
        a,
        await tx.appointment.findMany({
          where,
          orderBy: { startsAt: "asc" },
          take: 5,
        }),
      );
  }
  if (rights(a, "tasks").read !== "NONE") {
    const where = { ...scope(a, "tasks"), dueAt: { gte: from, lt: to } };
    const total = await tx.task.count({ where });
    const done = await tx.task.count({ where: { ...where, status: "DONE" } });
    result.taskCompletion = { total, done, ratio: total ? done / total : null };
    if (dashboard)
      result.dueTasks = await project(
        tx,
        a,
        await tx.task.findMany({
          where: { ...where, status: { not: "DONE" } },
          orderBy: { dueAt: "asc" },
          take: 5,
        }),
      );
  }
  return result;
}

async function convert(tx: Tx, a: Actor, lead: Lead) {
  const { id, agencyId, clientId } = lead;
  if (!rights(a, "leads").convert || !rights(a, "clients").create) deny();
  if (clientId) {
    const existing = await tx.client.findFirst({
      where: { AND: [scope(a, "clients"), { id: clientId }] },
    });
    if (!existing) conflict();
    return {
      lead: (await project(tx, a, [lead]))[0],
      client: (await project(tx, a, [existing]))[0],
    };
  }
  if (lead.stage !== "PROPOSAL") conflict();
  const client = await tx.client.create({
    data: {
      agencyId,
      ownerId: a.id,
      name: lead.company,
      service: lead.service,
    },
  });
  const won = await tx.lead.update({
    where: { id, agencyId, stage: "PROPOSAL", clientId: null },
    data: { stage: "WON", wonAt: new Date(), clientId: client.id },
  });
  const event = {
    agencyId,
    actorId: a.id,
    kind: "CONVERSION",
    text: "Lead converted to client",
  };
  await tx.activity.createMany({
    data: [
      { ...event, leadId: id },
      { ...event, clientId: client.id },
    ],
  });
  await audit(tx, a, "CONVERT", "leads", id);
  await audit(tx, a, "CREATE", "clients", client.id);
  const items = await project(tx, a, [won, client]);
  return { lead: items[0], client: items[1] };
}

async function meeting(tx: Tx, a: Actor, body: unknown, old?: Appointment) {
  if (old && old.status !== "SCHEDULED") conflict();
  const patch = old
    ? appointmentInput
        .partial()
        .extend({ status: meetingStatus.optional() })
        .parse(body)
    : appointmentInput.parse(body);
  const next = appointmentInput
    .extend({
      startsAt: z.date(),
      endsAt: z.date(),
      status: meetingStatus.optional(),
    })
    .strip()
    .parse({ ...old, ...patch });
  const { startsAt, endsAt } = next;
  if (startsAt >= endsAt) invalid();
  if (next.status === "COMPLETED" && startsAt > new Date()) conflict();
  if (
    next.status &&
    next.status !== "SCHEDULED" &&
    (old?.startsAt.getTime() !== startsAt.getTime() ||
      old?.endsAt.getTime() !== endsAt.getTime())
  )
    conflict();
  if ("leadId" in patch || "clientId" in patch) {
    if (next.clientId || next.leadId) await linked(tx, a, next);
  }
  const organizerId = await assignment(
    tx,
    a,
    "appointments",
    next.organizerId,
    old?.organizerId,
  );
  const agencyId = a.agencyId;
  if (!next.status || next.status === "SCHEDULED") {
    const overlap = await tx.appointment.findFirst({
      where: {
        agencyId,
        organizerId,
        status: "SCHEDULED",
        deletedAt: null,
        ...(old ? { id: { not: old.id } } : {}),
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      select: { id: true },
    });
    if (overlap) fail(409, "That time is unavailable.");
  }
  const data = { ...patch, organizerId };
  return old
    ? tx.appointment.update({ where: { id: old.id, agencyId }, data })
    : tx.appointment.create({ data: { ...next, agencyId, organizerId } });
}

async function mutate(
  tx: Tx,
  a: Actor,
  key: Resource,
  body: unknown,
  id?: string,
  action?: string,
) {
  const agencyId = a.agencyId;
  const where = { agencyId, id, deletedAt: null };
  const archived = { deletedAt: new Date() };
  const remove = action === "archive";
  let row: Row;
  if (key === "activities") {
    const data = z.strictObject({ ...parent, text: note }).parse(body);
    await linked(tx, a, data, true);
    row = await tx.activity.create({
      data: { ...data, actorId: a.id, agencyId, kind: "NOTE" },
    });
  } else if (key === "contacts") {
    requireRead(a, "clients");
    if (id) {
      const old = await tx.contact.findFirst({
        where: { ...where, client: scope(a, "clients") },
      });
      if (!old) missing();
      await linked(tx, a, { clientId: old.clientId }, true);
      if (remove && !rights(a, "clients").archive) deny();
      const patch = contactInput.omit({ clientId: true }).partial().parse(body);
      const next = { ...old, ...patch };
      if (!remove && !next.phone && !next.email) invalid();
      row = await tx.contact.update({
        where: { id, agencyId },
        data: remove ? archived : patch,
      });
    } else {
      const data = contactInput.parse(body);
      if (!data.phone && !data.email) invalid();
      await linked(tx, a, data, true);
      row = await tx.contact.create({ data: { agencyId, ...data } });
    }
  } else {
    requireRead(a, key);
    const grant = rights(a, key);
    if ((!id && !grant.create) || (remove && !grant.archive)) deny();
    const visible = { AND: [scope(a, key), where] };
    if (key === "leads") {
      if (id) {
        const old = await tx.lead.findFirst({ where: visible });
        if (!old) missing();
        if (!editable(a, key, old.ownerId)) deny();
        if (action === "convert") {
          z.strictObject({}).parse(body);
          return convert(tx, a, old);
        }
        if (action === "stage") {
          const patch = z
            .strictObject({
              stage: z.enum(["QUALIFIED", "PROPOSAL", "LOST"]),
              lostReason: note.optional(),
            })
            .parse(body);
          if ((patch.stage === "LOST") !== Boolean(patch.lostReason)) invalid();
          if (
            old.stage === "LOST" ||
            old.stage === "WON" ||
            (patch.stage === "PROPOSAL" && old.stage !== "QUALIFIED") ||
            (patch.stage === "QUALIFIED" && old.stage !== "NEW")
          )
            conflict();
          row = await tx.lead.update({ where: { id, agencyId }, data: patch });
          await tx.activity.create({
            data: {
              agencyId,
              actorId: a.id,
              kind: "STAGE",
              text: "Moved to " + patch.stage,
              leadId: id,
            },
          });
        } else {
          const patch = leadInput.partial().parse(body);
          if (
            ["WON", "LOST"].includes(old.stage) &&
            Object.keys(patch).some((k) => k !== "ownerId")
          )
            conflict();
          const ownerId = await assignment(
            tx,
            a,
            key,
            patch.ownerId,
            old.ownerId,
          );
          if (remove) await checkArchive(tx, agencyId, { leadId: id });
          row = await tx.lead.update({
            where: { id, agencyId },
            data: remove ? archived : { ...patch, ownerId },
          });
        }
      } else {
        const data = leadInput.parse(body);
        const ownerId = await assignment(tx, a, key, data.ownerId);
        row = await tx.lead.create({ data: { agencyId, ...data, ownerId } });
      }
    } else if (key === "clients") {
      if (id) {
        const old = await tx.client.findFirst({ where: visible });
        if (!old) missing();
        if (!editable(a, key, old.ownerId)) deny();
        const patch = clientInput.partial().parse(body);
        const ownerId = await assignment(
          tx,
          a,
          key,
          patch.ownerId,
          old.ownerId,
        );
        if (remove) await checkArchive(tx, agencyId, { clientId: id });
        row = await tx.client.update({
          where: { id, agencyId },
          data: remove ? archived : { ...patch, ownerId },
        });
      } else {
        const data = clientInput.parse(body);
        const ownerId = await assignment(tx, a, key, data.ownerId);
        row = await tx.client.create({ data: { agencyId, ...data, ownerId } });
      }
    } else if (key === "tasks") {
      if (id) {
        const old = await tx.task.findFirst({ where: visible });
        if (!old) missing();
        if (!editable(a, key, old.assigneeId)) deny();
        const patch = taskInput
          .partial()
          .extend({ status: taskStatus.optional() })
          .parse(body);
        const assigneeId = await assignment(
          tx,
          a,
          key,
          patch.assigneeId,
          old.assigneeId,
        );
        const next = { ...old, ...patch };
        if (
          ("leadId" in patch || "clientId" in patch) &&
          (next.leadId || next.clientId)
        )
          await linked(tx, a, next);
        if (old.status === "DONE" && next.status === "IN_PROGRESS") conflict();
        const completedAt =
          next.status === "DONE" ? (old.completedAt ?? new Date()) : null;
        row = await tx.task.update({
          where: { id, agencyId },
          data: remove ? archived : { ...patch, assigneeId, completedAt },
        });
      } else {
        const data = taskInput.parse(body);
        if (data.leadId || data.clientId) await linked(tx, a, data);
        const assigneeId = await assignment(tx, a, key, data.assigneeId);
        row = await tx.task.create({ data: { agencyId, ...data, assigneeId } });
      }
    } else {
      if (id) {
        const old = await tx.appointment.findFirst({ where: visible });
        if (!old) missing();
        if (!editable(a, key, old.organizerId)) deny();
        row = remove
          ? await tx.appointment.update({
              where: { id, agencyId },
              data: archived,
            })
          : await meeting(tx, a, body, old);
      } else row = await meeting(tx, a, body);
    }
  }
  await audit(tx, a, action ?? (id ? "UPDATE" : "CREATE"), key, row.id);
  return remove ? { id } : (await project(tx, a, [row]))[0];
}

async function checkArchive(
  tx: Tx,
  agencyId: string,
  link: { clientId: string } | { leadId: string },
) {
  const where = { agencyId, ...link, deletedAt: null };
  if (
    (await tx.task.count({ where: { ...where, status: { not: "DONE" } } })) ||
    (await tx.appointment.count({
      where: { ...where, status: "SCHEDULED" },
    })) ||
    ("clientId" in link &&
      (await tx.contact.count({
        where: { agencyId, clientId: link.clientId, deletedAt: null },
      })))
  )
    fail(409, "Resolve active linked records before archiving.");
}

export async function crm(tx: Tx, a: Actor, request: Request, path: string[]) {
  const [key, id, action] = path;
  const { method } = request;
  const params = new URL(request.url).searchParams;
  const query = Object.fromEntries(params);
  if (path.length > 3 || Object.keys(query).length !== params.size) invalid();
  if (method === "GET" && !id) {
    if (key === "dashboard" || key === "reports")
      return metrics(tx, a, query, key === "dashboard");
    if (key === "assignees") {
      const { module } = z
        .strictObject({ module: z.enum(modules) })
        .parse(query);
      if (!rights(a, module).assign) deny();
      return { items: await members(tx, a, module), nextCursor: null };
    }
  }
  if (!Object.hasOwn(filters, key)) missing();
  if (id && (!uuid.safeParse(id).success || key === "activities")) missing();
  if (
    action &&
    (method !== "POST" ||
      key !== "leads" ||
      !["convert", "stage"].includes(action))
  )
    missing();
  if (
    (method === "POST" && id && !action) ||
    (["PATCH", "DELETE"].includes(method) && !id)
  )
    missing();
  if (params.size && (method !== "GET" || id)) invalid();
  if (method === "GET") return list(tx, a, key as Resource, query, id);
  let body: unknown = {};
  if (method !== "DELETE") {
    const text = await request.text();
    if (text.length > 32000) invalid();
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        invalid();
      }
    }
    if (
      method === "PATCH" &&
      !Object.keys(z.record(z.string(), z.unknown()).parse(body)).length
    )
      invalid();
  }
  return mutate(
    tx,
    a,
    key as Resource,
    body,
    id,
    method === "DELETE" ? "archive" : action,
  );
}
