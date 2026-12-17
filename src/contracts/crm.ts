export type Person = { id: string; displayName: string };
export type Page<T> = { items: T[]; nextCursor: string | null };
export type Stage = "NEW" | "QUALIFIED" | "PROPOSAL" | "WON" | "LOST";
export type Priority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type AppointmentStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED";
type Base = { id: string; createdAt: string; allowedActions: string[] };
type Owned = Base & { updatedAt: string; ownerId: string; owner: Person };
type Linked = Base & { leadId: string | null; clientId: string | null };
export type LeadDTO = Owned & {
  company: string;
  service: string;
  source: string;
  valueMinor: number;
  stage: Stage;
  clientId: string | null;
  email: string | null;
  lostReason: string | null;
  wonAt: string | null;
};
export type ClientDTO = Owned & { name: string; service: string | null };
export type ContactDTO = Base & {
  clientId: string;
  updatedAt: string;
  name: string;
  email: string | null;
  phone: string | null;
};
export type ActivityDTO = Linked & {
  actorId: string;
  actor: Person;
  kind: string;
  text: string;
};
export type AppointmentDTO = Linked & {
  updatedAt: string;
  organizerId: string;
  organizer: Person;
  title: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
};
export type TaskDTO = Linked & {
  updatedAt: string;
  assigneeId: string;
  assignee: Person;
  title: string;
  dueAt: string | null;
  completedAt: string | null;
  status: TaskStatus;
  priority: Priority;
};
export type ReportDTO = {
  asOf: string;
  from: string;
  to: string;
  openLeads?: number;
  pipeline?: { stage: Stage; count: number; valueMinor: number }[];
  wonLeads?: number;
  wonValueMinor?: number;
  activeClients?: number;
  upcomingMeetings?: number;
  taskCompletion?: { done: number; total: number; ratio: number | null };
};
export type DashboardDTO = ReportDTO & {
  recentLeads?: LeadDTO[];
  agenda?: AppointmentDTO[];
  dueTasks?: TaskDTO[];
};
