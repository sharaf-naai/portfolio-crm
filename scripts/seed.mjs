import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { employee } from "../src/contracts/access.ts";

const { DATABASE_URL, DEMO_PASSWORD } = process.env;
if (
  !DATABASE_URL ||
  !DEMO_PASSWORD ||
  DEMO_PASSWORD.length < 12 ||
  !["/clientos_demo", "/clientos_test"].includes(new URL(DATABASE_URL).pathname)
)
  throw Error(
    "Seeding requires a dedicated demo or test database and DEMO_PASSWORD.",
  );
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: DATABASE_URL }),
});
const later = (minutes) => new Date(Date.now() + minutes * 60000);
try {
  if (await db.agency.count()) {
    console.log("Workspace already initialized. Seed skipped.");
  } else {
    const passwords = await Promise.all(
      Array.from({ length: 4 }, () => hashPassword(DEMO_PASSWORD)),
    );
    await db.$transaction(async (tx) => {
      for (const studio of ["studio", "orbit"]) {
        const agency = await tx.agency.create({
          data: {
            name: studio === "studio" ? "Folio Studio" : "Orbit Creative",
            timeZone: "Africa/Casablanca",
            isDemo: true,
          },
        });
        const agencyId = agency.id;
        const ids = [];
        for (const role of ["ADMIN", "EMPLOYEE"]) {
          const id = crypto.randomUUID(),
            email = role.toLowerCase() + "@" + studio + ".test";
          const name =
            studio === "studio"
              ? role === "ADMIN"
                ? "Alex Vale"
                : "Iris Lane"
              : role === "ADMIN"
                ? "Leo Cove"
                : "Sam Verne";
          await tx.user.create({
            data: {
              id,
              email,
              name,
              emailVerified: true,
              accounts: {
                create: {
                  providerId: "credential",
                  accountId: id,
                  password: passwords.pop(),
                },
              },
            },
          });
          ids.push(
            (
              await tx.membership.create({
                data: {
                  agencyId,
                  userId: id,
                  email,
                  role,
                  status: "ACTIVE",
                  grants: employee,
                },
              })
            ).id,
          );
        }
        const client = await tx.client.create({
          data: {
            agencyId,
            ownerId: ids[1],
            name: studio === "studio" ? "Cedar Press" : "Orbital Paper",
            service: "Brand strategy",
          },
        });
        const clientId = client.id;
        await tx.contact.create({
          data: {
            agencyId,
            clientId,
            name: "Kit Lake",
            email: "kit@" + studio + ".test",
          },
        });
        await tx.activity.create({
          data: {
            agencyId,
            clientId,
            actorId: ids[1],
            kind: "NOTE",
            text: "Client selected the editorial direction. Prepare print proofs.",
          },
        });
        for (const [i, company] of [
          "Kindred Goods",
          "Muse Editions",
          "Dune Ceramics",
          "Waxwing",
          "Grove House",
          "Lumen Audio",
          "Stillwater",
        ].entries()) {
          const stage = [
            "PROPOSAL",
            "NEW",
            "QUALIFIED",
            "PROPOSAL",
            "QUALIFIED",
            "NEW",
            "WON",
          ][i];
          await tx.lead.create({
            data: {
              agencyId,
              ownerId: ids[i % 2],
              company: studio === "studio" ? company : "Orbit " + company,
              service: ["Brand identity", "Digital campaign", "Art direction"][
                i % 3
              ],
              source: i % 2 ? "Referral" : "Website",
              stage,
              valueMinor: [
                840000, 320000, 610000, 525000, 440000, 900000, 720000,
              ][i],
              createdAt: later(-60 * i),
              ...(stage === "WON" ? { clientId, wonAt: later(-5) } : {}),
            },
          });
        }
        for (const [i, title] of [
          "Creative review",
          "Campaign planning",
          "Print handoff",
        ].entries())
          await tx.appointment.create({
            data: {
              agencyId,
              clientId,
              title,
              organizerId: ids[i % 2],
              startsAt: later(10 + 80 * i),
              endsAt: later(55 + 80 * i),
            },
          });
        for (const [i, title] of [
          "Approve the moodboard",
          "Send print proofs",
          "Review launch concepts",
          "Prepare creative brief",
        ].entries())
          await tx.task.create({
            data: {
              agencyId,
              clientId,
              title,
              assigneeId: ids[i % 2],
              priority: i ? "MEDIUM" : "HIGH",
              dueAt: later(40 + 120 * i),
              ...(i > 1 ? { status: "DONE", completedAt: new Date() } : {}),
            },
          });
      }
    });
  }
} finally {
  await db.$disconnect();
}
