import { createHash, randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import {
  employee,
  grantSchema,
  type MembershipDTO,
  type ViewerDTO,
} from "@/contracts/access";
import {
  actor,
  audit,
  db,
  fail,
  grants,
  handle,
  identity,
  respond,
  type Actor,
} from "./core";

const role = z.enum(["ADMIN", "EMPLOYEE"]);
const email = z.email().max(254).toLowerCase();
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const teamSelect = {
  id: true,
  email: true,
  user: { select: { name: true } },
  role: true,
  grants: true,
  status: true,
  expiresAt: true,
} as const;
function requireAdmin(m: Actor) {
  if (m.role !== "ADMIN") fail(403, "Administrator access required.");
}

export async function viewer(): Promise<ViewerDTO> {
  const m = await actor(db);
  const { name, currency, timeZone, isDemo } = m.agency;
  const user = await db.user.findUniqueOrThrow({
    where: { id: m.userId! },
    select: { name: true },
  });
  return {
    id: m.id,
    name: user.name,
    email: m.email,
    role: m.role,
    grants: grants(m),
    agency: { name, currency, timeZone, isDemo },
  };
}

export function workspaces(req: Request) {
  return respond(req, async () => {
    const { user, session } = await identity();
    const where = { userId: user.id, status: "ACTIVE" };
    if (req.method === "GET")
      return db.membership.findMany({
        where,
        select: { id: true, agency: { select: { name: true, isDemo: true } } },
      });
    const { membershipId } = z
      .strictObject({ membershipId: z.uuid() })
      .parse(await req.json());
    if (
      !(await db.membership.findFirst({
        where: { ...where, id: membershipId },
      }))
    )
      fail(403, "Workspace unavailable.");
    await db.session.update({
      where: { id: session.id, userId: user.id },
      data: { membershipId },
    });
    return { membershipId };
  });
}

export function list(req: Request) {
  return handle(req, async (tx, m) => {
    requireAdmin(m);
    const rows = await tx.membership.findMany({
      where: { agencyId: m.agencyId },
      select: teamSelect,
      orderBy: { email: "asc" },
    });
    return rows.map(({ user, expiresAt, grants, ...rest }): MembershipDTO => ({
      ...rest,
      name: user?.name ?? null,
      expiresAt: expiresAt?.toISOString() ?? null,
      grants: grantSchema.parse(grants),
    }));
  });
}

export function invite(req: Request) {
  return handle(
    req,
    async (tx, m) => {
      requireAdmin(m);
      const input = z
        .strictObject({
          email,
          role: role.default("EMPLOYEE"),
          grants: grantSchema.default(employee),
        })
        .parse(await req.json());
      const { agencyId } = m;
      const old = await tx.membership.findUnique({
        where: { agencyId_email: { agencyId, email: input.email } },
      });
      if (old?.userId)
        fail(409, "This account already belongs to this workspace.");
      const token = randomBytes(32).toString("hex");
      const data = {
        ...input,
        status: "INVITED",
        inviteDigest: digest(token),
        expiresAt: new Date(Date.now() + 48 * 3600000),
      };
      const member = old
        ? await tx.membership.update({ where: { agencyId, id: old.id }, data })
        : await tx.membership.create({ data: { agencyId, ...data } });
      await audit(tx, m, "invite", "Membership", member.id);
      return {
        id: member.id,
        url: process.env.BETTER_AUTH_URL + "/join#" + token,
      };
    },
    201,
  );
}

export function accept(req: Request) {
  return respond(req, async () => {
    const input = z
      .strictObject({
        token: z.string().regex(/^[0-9a-f]{64}$/),
        email,
        name: z.string().trim().min(1).max(160).optional(),
        password: z.string().min(12).max(128).optional(),
      })
      .parse(await req.json());
    const where = {
      email: input.email,
      status: "INVITED",
      inviteDigest: digest(input.token),
      expiresAt: { gt: new Date() },
    };
    const membership = await db.membership.findFirst({ where });
    if (!membership) fail(400, "Invalid or expired invitation.");
    let user = await db.user.findUnique({ where: { email: input.email } });
    if (user) {
      const current = await identity();
      if (user.id !== current.user.id || !user.emailVerified)
        fail(403, "Sign in with the invited account.");
    } else if (!input.name || !input.password)
      fail(400, "Enter your name and a password of 12 or more characters.");
    const password = user ? null : await hashPassword(input.password!);
    return db.$transaction(async (tx) => {
      const { id, agencyId } = membership;
      const claimed = await tx.membership.updateMany({
        where: { ...where, id, agencyId, expiresAt: { gt: new Date() } },
        data: { inviteDigest: null, expiresAt: null, status: "ACTIVE" },
      });
      if (!claimed.count) fail(409, "Invitation is no longer valid.");
      if (password) {
        const uid = crypto.randomUUID();
        user = await tx.user.create({
          data: {
            id: uid,
            email: input.email,
            name: input.name!,
            emailVerified: true,
            accounts: {
              create: { accountId: uid, providerId: "credential", password },
            },
          },
        });
      }
      const active = await tx.membership.update({
        where: { id, agencyId },
        data: { userId: user!.id },
      });
      await audit(tx, active, "accept", "Membership", id);
      return { id };
    });
  });
}

export function change(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handle(req, async (tx, m) => {
    requireAdmin(m);
    const id = z.uuid().parse((await context.params).id);
    const changes = z
      .strictObject({
        role: role.optional(),
        grants: grantSchema.optional(),
        status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
      })
      .refine((v) => Object.keys(v).length > 0)
      .parse(await req.json());
    const where = { id, agencyId: m.agencyId };
    const old = await tx.membership.findFirst({ where });
    if (!old) fail(404, "Member unavailable.");
    if (id === m.id) fail(409, "You cannot change your own access.");
    if (changes.status === "ACTIVE" && !old.userId)
      fail(409, "A new invitation is required.");
    if (
      old.status === "ACTIVE" &&
      old.role === "ADMIN" &&
      (changes.role === "EMPLOYEE" || changes.status === "INACTIVE") &&
      (await tx.membership.count({
        where: { agencyId: m.agencyId, status: "ACTIVE", role: "ADMIN" },
      })) <= 1
    )
      fail(409, "Keep at least one active administrator.");
    await tx.membership.update({
      where,
      data: {
        ...changes,
        ...(changes.status === "INACTIVE"
          ? { inviteDigest: null, expiresAt: null }
          : {}),
      },
    });
    if (changes.status === "INACTIVE" && old.userId)
      await tx.session.deleteMany({
        where: {
          userId: old.userId,
          OR: [{ membershipId: id }, { membershipId: null }],
        },
      });
    await audit(
      tx,
      m,
      "update " + Object.keys(changes).join(", "),
      "Membership",
      id,
    );
    return { id };
  });
}

export function settings(req: Request) {
  return handle(req, async (tx, m) => {
    requireAdmin(m);
    const data = z
      .strictObject({
        timeZone: z
          .string()
          .refine(
            (v) =>
              v === "UTC" || Intl.supportedValuesOf("timeZone").includes(v),
            "Choose an IANA time zone.",
          ),
        currency: z
          .string()
          .refine(
            (v) => Intl.supportedValuesOf("currency").includes(v),
            "Invalid currency.",
          ),
      })
      .parse(await req.json());
    if (
      data.currency !== m.agency.currency &&
      (await tx.lead.count({ where: { agencyId: m.agencyId } }))
    )
      fail(409, "Currency is locked after the first lead.");
    await tx.agency.update({ where: { id: m.agencyId }, data });
    await audit(tx, m, "settings", "Agency", m.agencyId);
    return data;
  });
}
