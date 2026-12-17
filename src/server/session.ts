import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { preview } from "./mode";

export async function session() {
  const requestHeaders = await headers();
  if (preview) redirect("/dashboard");
  const { auth } = await import("./auth");
  return auth().api.getSession({ headers: requestHeaders });
}

export async function entry(): Promise<never> {
  const current = await session();
  if (!current) redirect("/login");
  const { db } = await import("./db");
  const saved = await db.session.findUnique({
    where: { id: current.session.id },
  });
  const memberships = await db.membership.findMany({
    where: { userId: current.user.id, status: "ACTIVE" },
    select: { id: true, agency: { select: { name: true, isDemo: true } } },
  });
  if (
    saved &&
    (saved.membershipId
      ? memberships.some((m) => m.id === saved.membershipId)
      : memberships.length === 1)
  )
    redirect("/dashboard");
  redirect("/login?choose=1");
}
