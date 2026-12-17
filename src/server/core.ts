import { preview } from "@/server/mode";
import { headers } from "next/headers";
import { Prisma, type Agency, type Membership } from "@prisma/client";
import { ZodError } from "zod";
import { admin, grantSchema, type Module } from "@/contracts/access";
import { auth } from "./auth";
import { db } from "./db";
export { db };

export type Tx = Prisma.TransactionClient;
export type Actor = Membership & { agency: Agency };
export function fail(status: number, message: string): never {
  throw new RequestError(message, status);
}
export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export function grants(m: Membership) {
  if (m.status !== "ACTIVE") fail(403, "Inactive membership.");
  if (m.role === "ADMIN") return admin;
  const parsed = grantSchema.safeParse(m.grants);
  if (m.role !== "EMPLOYEE" || !parsed.success)
    fail(403, "Invalid permissions.");
  return parsed.data;
}
export const rights = (m: Membership, module: Module) => grants(m)[module];
export const canReport = (m: Membership) => grants(m).reports;

export async function identity() {
  const requestHeaders = await headers();
  const session = await auth().api.getSession({ headers: requestHeaders });
  if (!session) fail(401, "Sign in to continue.");
  return session;
}

export async function actor(tx: Tx, lock = false): Promise<Actor> {
  const { session, user } = await identity();
  const saved = await tx.session.findFirst({
    where: { id: session.id, userId: user.id, expiresAt: { gt: new Date() } },
  });
  if (!saved) fail(401, "Session expired.");
  const where = {
    userId: user.id,
    status: "ACTIVE",
    id: saved.membershipId ?? undefined,
  };
  const rows = await tx.membership.findMany({
    where,
    take: 2,
    include: { agency: true },
  });
  if (rows.length !== 1) fail(403, "Choose an active workspace.");
  if (!lock) return rows[0];
  await tx.$queryRaw`SELECT id FROM "Agency" WHERE id=${rows[0].agencyId}::uuid FOR UPDATE`;
  const active = await tx.membership.findFirst({
    where: { ...where, id: rows[0].id },
    include: { agency: true },
  });
  if (!active) fail(403, "Access revoked.");
  return active;
}

export async function audit(
  tx: Tx,
  m: Membership,
  action: string,
  targetType: string,
  targetId: string,
) {
  await tx.auditEvent.create({
    data: {
      agencyId: m.agencyId,
      actorId: m.id,
      action,
      targetType,
      targetId,
      requestId: crypto.randomUUID(),
      summary: action + " " + targetType,
    },
  });
}

const codes: Record<number, string> = {
  400: "INVALID_INPUT",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  500: "INTERNAL",
};
export async function respond(
  request: Request,
  fn: () => Promise<unknown>,
  status = 200,
) {
  if (preview)
    return Response.json(
      { error: { message: "The API is disabled in sample mode." } },
      { status: 503 },
    );
  const headers = { "Cache-Control": "private, no-store" };
  try {
    if (
      request.method !== "GET" &&
      (!request.headers.get("origin") ||
        request.headers.get("origin") !== process.env.BETTER_AUTH_URL)
    )
      fail(403, "Invalid request origin.");
    return Response.json({ data: await fn() }, { status, headers });
  } catch (error) {
    const validation = error instanceof ZodError;
    const conflict =
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2003", "P2034"].includes(error.code);
    const code =
      error instanceof RequestError
        ? error.status
        : validation || error instanceof SyntaxError
          ? 400
          : conflict
            ? 409
            : 500;
    const requestId = crypto.randomUUID();
    if (code === 500)
      console.error(
        "Request failed",
        requestId,
        error instanceof Error ? error.name : "Unknown",
        error instanceof Prisma.PrismaClientKnownRequestError ? error.code : "",
      );
    const message =
      error instanceof RequestError
        ? error.message
        : validation
          ? error.issues[0].message
          : code === 400
            ? "Malformed request."
            : conflict
              ? "Record conflict. Refresh and retry."
              : "Unable to process the request.";
    return Response.json(
      {
        error: {
          code: codes[code],
          message,
          requestId,
          fieldErrors: validation ? error.flatten().fieldErrors : undefined,
        },
      },
      { status: code, headers },
    );
  }
}

export function handle(
  request: Request,
  fn: (tx: Tx, actor: Actor) => Promise<unknown>,
  status = 200,
) {
  return respond(
    request,
    () =>
      db.$transaction(async (tx) =>
        fn(tx, await actor(tx, request.method !== "GET")),
      ),
    status,
  );
}
