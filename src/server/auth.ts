import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "./db";

function configure() {
  if (
    !process.env.BETTER_AUTH_SECRET ||
    !process.env.BETTER_AUTH_URL ||
    !process.env.DATABASE_URL
  )
    throw new Error("Missing server configuration");
  return betterAuth({
    database: prismaAdapter(db, { provider: "postgresql" }),
    advanced: { database: { generateId: "uuid" } },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      requireEmailVerification: true,
    },
  });
}
let instance: ReturnType<typeof configure>;
export const auth = () => (instance ??= configure());
