import { z } from "zod";

export const modules = ["leads", "clients", "appointments", "tasks"] as const;
export type Module = (typeof modules)[number];
export const scopes = ["NONE", "OWN", "ALL"] as const;
const scope = z.enum(scopes);
const permission = z
  .strictObject({
    read: scope,
    edit: scope,
    create: z.boolean(),
    assign: z.boolean(),
    archive: z.boolean(),
    convert: z.boolean(),
  })
  .refine(
    (p) =>
      scopes.indexOf(p.edit) <= scopes.indexOf(p.read) &&
      (!p.assign || p.edit === "ALL") &&
      (p.edit !== "NONE" || !(p.create || p.archive || p.convert)),
    "Editing requires matching visibility. Assignment requires edit access to all records.",
  );
export const grantSchema = z
  .strictObject({
    leads: permission,
    clients: permission,
    appointments: permission,
    tasks: permission,
    reports: z.boolean(),
  })
  .refine(
    (g) => !g.leads.convert || g.clients.create,
    "Conversion requires client creation.",
  );
export type Grants = z.infer<typeof grantSchema>;
const own = {
  read: "OWN",
  edit: "OWN",
  create: true,
  assign: false,
  archive: false,
  convert: false,
} as const;
const all = {
  read: "ALL",
  edit: "ALL",
  create: true,
  assign: true,
  archive: true,
  convert: true,
} as const;
export const employee: Grants = {
  leads: { ...own, convert: true },
  clients: { ...own, read: "ALL" },
  appointments: own,
  tasks: own,
  reports: false,
};
export const admin: Grants = {
  leads: all,
  clients: all,
  appointments: all,
  tasks: all,
  reports: true,
};

export type ViewerDTO = {
  preview?: boolean;
  id: string;
  name: string;
  email: string;
  role: string;
  grants: Grants;
  agency: { name: string; currency: string; timeZone: string; isDemo: boolean };
};
export type MembershipDTO = Pick<
  ViewerDTO,
  "id" | "email" | "role" | "grants"
> & {
  status: string;
  name: string | null;
  expiresAt: string | null;
};

export const sampleViewer: ViewerDTO = {
  preview: true,
  id: "alex",
  name: "Alex Vale",
  email: "admin@studio.test",
  role: "ADMIN",
  grants: admin,
  agency: {
    name: "Folio Studio",
    currency: "USD",
    timeZone: "Africa/Casablanca",
    isDemo: true,
  },
};
