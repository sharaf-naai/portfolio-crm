"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { type ViewerDTO } from "@/contracts/access";
import type {
  Page,
  ClientDTO,
  LeadDTO,
  TaskDTO,
  AppointmentDTO,
} from "@/contracts/crm";
import {
  Button,
  WorkspaceShell,
  Dialog,
  InlineAlert,
  Search,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { api, Viewer, label, useData } from "./shared";

export function Logout() {
  const [error, set] = useState("");
  return (
    <>
      <Button
        variant="dark"
        onClick={async () => {
          try {
            await api("auth/sign-out", "POST", {});
            location.replace("/login");
          } catch {
            set("Sign-out failed. Please retry.");
          }
        }}
      >
        Sign out
      </Button>
      {error && <InlineAlert>{error}</InlineAlert>}
    </>
  );
}

function Results({ section, q }: { section: string; q: string }) {
  const resource = section === "calendar" ? "appointments" : section;
  const { data, error, reload } = useData<
    Page<ClientDTO | LeadDTO | TaskDTO | AppointmentDTO>
  >(resource + "?limit=4&q=" + encodeURIComponent(q));
  if (error)
    return (
      <InlineAlert>
        {error} <Button onClick={reload}>Retry</Button>
      </InlineAlert>
    );
  if (!data) return <Skeleton />;
  return (
    <div className="stack">
      <strong>{label(section)}</strong>
      {data.items.map((r) => (
        <a
          key={r.id}
          href={
            "/" +
            section +
            ("title" in r
              ? "?q=" + encodeURIComponent(r.title.slice(0, 100))
              : "/" + r.id) +
            ("startsAt" in r ? "&start=" + encodeURIComponent(r.startsAt) : "")
          }
        >
          {"company" in r ? r.company : "name" in r ? r.name : r.title}
        </a>
      ))}
      {!data.items.length && <small>No results</small>}
    </div>
  );
}

export function Shell({
  viewer,
  children,
}: {
  viewer: ViewerDTO;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [dialog, setDialog] = useState("");
  const [q, setQ] = useState("");
  const g = viewer.grants;
  const sections = {
    dashboard: true,
    leads: g.leads.read !== "NONE",
    clients: g.clients.read !== "NONE",
    calendar: g.appointments.read !== "NONE",
    tasks: g.tasks.read !== "NONE",
    reports: g.reports,
    settings: viewer.role === "ADMIN",
  };
  const navigation = Object.entries(sections)
    .filter(([, allowed]) => allowed)
    .map(([key]) => ({
      href: "/" + key,
      label: key === "settings" ? "Team & access" : label(key),
    }));
  const searchable = navigation.filter((n) =>
    ["/clients", "/leads", "/calendar", "/tasks"].includes(n.href),
  );
  const allowed = navigation.some(
    (n) => pathname === n.href || pathname.startsWith(n.href + "/"),
  );
  return (
    <Viewer.Provider value={viewer}>
      <WorkspaceShell
        name={viewer.name}
        agency={viewer.agency.name + (viewer.agency.isDemo ? " · Demo" : "")}
        role={label(viewer.role)}
        navigation={navigation}
        search={
          searchable.length ? (
            <Button variant="secondary" onClick={() => setDialog("Search")}>
              Search
            </Button>
          ) : null
        }
        userMenu={
          <Button variant="dark" onClick={() => setDialog("Profile")}>
            Profile
          </Button>
        }
      >
        {allowed ? (
          children
        ) : (
          <EmptyState title="Access denied">
            <p>Ask an administrator for access.</p>
            <Link href="/dashboard">Return to dashboard</Link>
          </EmptyState>
        )}
        <Dialog open={!!dialog} title={dialog} onClose={() => setDialog("")}>
          {dialog === "Search" ? (
            <div className="stack">
              <Search
                label="Search workspace"
                value={q}
                maxLength={100}
                onChange={(e) => setQ(e.target.value)}
              />
              {q.trim() &&
                searchable.map((s) => (
                  <Results
                    key={s.href}
                    section={s.href.slice(1)}
                    q={q.trim()}
                  />
                ))}
            </div>
          ) : (
            <div className="stack">
              <h2>{viewer.name}</h2>
              <p>{viewer.email}</p>
              <p>
                {label(viewer.role)} · {viewer.agency.timeZone}
              </p>
              {viewer.preview ? (
                <p>
                  Fictional workspace. Changes stay in this browser. Use sample
                  data only.
                </p>
              ) : (
                <>
                  <a href="/login?choose=1">Switch workspace</a>
                  <Logout />
                </>
              )}
            </div>
          )}
        </Dialog>
      </WorkspaceShell>
    </Viewer.Provider>
  );
}
