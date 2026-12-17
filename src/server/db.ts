import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalDB = globalThis as typeof globalThis & { clientOS?: PrismaClient };
export const db = (globalDB.clientOS ??= new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
}));
