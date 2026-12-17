"use client";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Temporal } from "@js-temporal/polyfill";
import {
  Badge,
  Button,
  Card,
  DataRow,
  Dialog,
  EmptyState,
  InlineAlert,
  Input,
  Search,
  Select,
  Skeleton,
  Tabs,
  Toast,
} from "@/components/ui";
import type {
  AppointmentDTO,
  TaskDTO,
  Person,
  Page,
  LeadDTO,
  ClientDTO,
} from "@/contracts/crm";
import { api, label, useData, useViewer } from "./shared";
import "@/styles/schedule.css";
type Resource = "appointments" | "tasks";
type Entry = AppointmentDTO | TaskDTO;
const priorities = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const statuses = ["TODO", "IN_PROGRESS", "DONE"];
const options = (values: string[]) =>
  values.map((v) => (
    <option value={v} key={v}>
      {label(v)}
    </option>
  ));
function local(value: string, zone: string) {
  return Temporal.Instant.from(value)
    .toZonedDateTimeISO(zone)
    .toPlainDateTime()
    .toString({ smallestUnit: "minute" });
}
function Editor({
  resource,
  row,
  client,
  lead,
  save,
  pending,
}: {
  resource: Resource;
  row?: Entry;
  client: string;
  lead: string;
  pending: boolean;
  save: (body: object) => void;
}) {
  const viewer = useViewer(),
    zone = viewer.agency.timeZone,
    meeting = resource === "appointments";
  const old = row && "startsAt" in row ? row : null;
  const task = row && "dueAt" in row ? row : null;
  const start = old?.startsAt ?? task?.dueAt;
  const [error, setError] = useState(""),
    [search, setSearch] = useState("");
  const assign = row
    ? row.allowedActions.includes("assign")
    : viewer.grants[resource].assign;
  const owners = useData<Page<Person>>(
    assign ? "assignees?module=" + resource : null,
  );
  const person = old?.organizer ?? task?.assignee;
  const c = row ? row.clientId : client,
    l = row ? row.leadId : lead;
  const [link, setLink] = useState(c ? "clients/" + c : l ? "leads/" + l : "");
  const selected = useData<ClientDTO | LeadDTO>(link || null);
  const filter = "?q=" + encodeURIComponent(search);
  const clients = useData<Page<ClientDTO>>(
    viewer.grants.clients.read !== "NONE" ? "clients" + filter : null,
  );
  const leads = useData<Page<LeadDTO>>(
    viewer.grants.leads.read !== "NONE" ? "leads" + filter : null,
  );
  const list = [...(clients.data?.items ?? []), ...(leads.data?.items ?? [])];
  if (selected.data && !list.some((r) => r.id === selected.data?.id))
    list.unshift(selected.data);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const time = String(form.get("time"));
    const [type, id] = link.split("/");
    const body = {
      title: form.get("title"),
      ...(assign
        ? { [meeting ? "organizerId" : "assigneeId"]: form.get("person") }
        : {}),
      ...(row && !c && !l && !link
        ? {}
        : {
            clientId: type === "clients" ? id : null,
            leadId: type === "leads" ? id : null,
          }),
    };
    try {
      const instant =
        time && start && time === local(start, zone)
          ? Temporal.Instant.from(start)
          : time
            ? Temporal.PlainDateTime.from(time)
                .toZonedDateTime(zone, { disambiguation: "reject" })
                .toInstant()
            : null;
      setError("");
      if (meeting && instant)
        save({
          ...body,
          startsAt: instant.toString(),
          endsAt: instant
            .add({ minutes: Number(form.get("minutes")) })
            .toString(),
        });
      if (!meeting)
        save({
          ...body,
          dueAt: instant?.toString() ?? null,
          priority: form.get("priority"),
          ...(task ? { status: form.get("status") } : {}),
        });
    } catch {
      setError(
        "Choose a valid date and duration. Avoid skipped or repeated clock times in " +
          zone +
          ".",
      );
    }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <Input
        label="Title"
        name="title"
        required
        maxLength={160}
        defaultValue={row?.title}
      />
      <Input
        label={(meeting ? "Start" : "Due") + " (" + zone + ")"}
        name="time"
        type="datetime-local"
        required={meeting}
        defaultValue={start ? local(start, zone) : ""}
      />
      {meeting ? (
        <Input
          label="Duration in minutes"
          name="minutes"
          type="number"
          min={1}
          required
          defaultValue={
            old
              ? Math.round(
                  (Date.parse(old.endsAt) - Date.parse(old.startsAt)) / 60000,
                )
              : 30
          }
        />
      ) : (
        <div className="row">
          <Select
            label="Priority"
            name="priority"
            defaultValue={task?.priority ?? "MEDIUM"}
          >
            {options(priorities)}
          </Select>
          {task && (
            <Select label="Status" name="status" defaultValue={task.status}>
              {options(
                statuses.filter(
                  (s) => task.status !== "DONE" || s !== "IN_PROGRESS",
                ),
              )}
            </Select>
          )}
        </div>
      )}
      {owners.data && (
        <Select
          label={meeting ? "Organizer" : "Assignee"}
          name="person"
          defaultValue={person?.id ?? viewer.id}
        >
          {person && !owners.data.items.some((p) => p.id === person.id) && (
            <option value={person.id}>{person.displayName} (inactive)</option>
          )}
          {owners.data.items.map((p) => (
            <option key={p.id} value={p.id}>
              {p.displayName}
            </option>
          ))}
        </Select>
      )}
      {(viewer.grants.clients.read !== "NONE" ||
        viewer.grants.leads.read !== "NONE") && (
        <>
          <Search
            label="Find a client or lead"
            maxLength={100}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            label="Linked record"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          >
            <option value="">No link</option>
            {link && !list.some((r) => link.endsWith("/" + r.id)) && (
              <option value={link}>Selected record</option>
            )}
            {list.map((r) =>
              "company" in r ? (
                <option value={"leads/" + r.id} key={r.id}>
                  Lead · {r.company}
                </option>
              ) : (
                <option value={"clients/" + r.id} key={r.id}>
                  Client · {r.name}
                </option>
              ),
            )}
          </Select>
        </>
      )}
      {[owners, selected, clients, leads].map((source, i) =>
        source.error ? (
          <InlineAlert key={i}>
            {source.error}{" "}
            <Button variant="secondary" onClick={source.reload}>
              Retry
            </Button>
          </InlineAlert>
        ) : null,
      )}
      {error && <InlineAlert>{error}</InlineAlert>}
      <Button disabled={pending || (assign && !owners.data)} type="submit">
        {pending
          ? "Saving…"
          : row
            ? "Save changes"
            : meeting
              ? "Create meeting"
              : "Create task"}
      </Button>
    </form>
  );
}
export default function Schedule({ resource }: { resource: Resource }) {
  return (
    <Suspense fallback={<Skeleton />}>
      <ScheduleView resource={resource} />
    </Suspense>
  );
}
function ScheduleView({ resource }: { resource: Resource }) {
  const viewer = useViewer(),
    params = useSearchParams(),
    zone = viewer.agency.timeZone,
    access = viewer.grants[resource];
  const meeting = resource === "appointments",
    noun = meeting ? "meeting" : "task";
  const [now, setNow] = useState(() => Temporal.Now.instant());
  useEffect(() => {
    const timer = setInterval(() => setNow(Temporal.Now.instant()), 60000);
    return () => clearInterval(timer);
  }, []);
  const today = now.toZonedDateTimeISO(zone).toPlainDate();
  const [date, setDate] = useState(() => {
      const start = params.get("start");
      if (!start || !/^\d{4}-\d{2}-\d{2}T/.test(start)) return today;
      try {
        return Temporal.Instant.from(start)
          .toZonedDateTimeISO(zone)
          .toPlainDate();
      } catch {
        return today;
      }
    }),
    [view, setView] = useState("Week");
  const [status, setStatus] = useState(""),
    [priority, setPriority] = useState(""),
    [mine, setMine] = useState("All");
  const [q, setQ] = useState(params.get("q") ?? ""),
    [pages, setPages] = useState<string[]>([]);
  const [notice, setNotice] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const [dialog, setDialog] = useState(
    access.create && params.get("new") === "1" ? "New " + noun : "",
  );
  const [current, setCurrent] = useState<Entry>();
  const client = params.get("clientId") ?? "",
    lead = params.get("leadId") ?? "";
  const month = view === "Month";
  const start = month
    ? date.with({ day: 1 })
    : date.subtract({ days: date.dayOfWeek - 1 });
  const end = start.add(month ? { months: 1 } : { days: 7 });
  const query = new URLSearchParams({ limit: "100" });
  if (q) query.set("q", q);
  if (client) query.set("clientId", client);
  if (lead) query.set("leadId", lead);
  if (meeting) {
    query.set(
      "from",
      view === "Upcoming"
        ? now.toString({ smallestUnit: "millisecond" })
        : start.toString(),
    );
    if (view === "Upcoming") query.set("status", "SCHEDULED");
    else query.set("to", end.toString());
  } else {
    query.set("sort", "dueAt");
    query.set("direction", "asc");
    if (mine === "Mine") query.set("assigneeId", viewer.id);
    if (priority) query.set("priority", priority);
    if (status) query.set("status", status);
  }
  if (pages.length) query.set("cursor", pages[pages.length - 1]);
  const {
    data,
    error: loadError,
    reload,
  } = useData<Page<Entry>>(
    access.read === "NONE" ? null : resource + "?" + query,
  );
  if (access.read === "NONE")
    return (
      <InlineAlert>
        Access denied. Contact your workspace administrator.
      </InlineAlert>
    );
  function open(title: string, row?: Entry) {
    setError("");
    setCurrent(row);
    setDialog(title);
  }
  async function change(row: Entry | undefined, body: object, archive = false) {
    setPending(true);
    setError("");
    try {
      await api(
        resource + (row ? "/" + row.id : ""),
        archive ? "DELETE" : row ? "PATCH" : "POST",
        archive ? undefined : body,
      );
      setNotice(
        (meeting ? "Meeting" : "Task") +
          (archive ? " archived" : row ? " updated" : " created"),
      );
      setDialog("");
      setPages([]);
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  function jump(direction: number) {
    setPages([]);
    setDate(
      direction === 0
        ? today
        : start.add(month ? { months: direction } : { days: 7 * direction }),
    );
  }
  const meetings =
    data?.items
      .filter((r): r is AppointmentDTO => "startsAt" in r)
      .map((r) => ({
        ...r,
        localStart: local(r.startsAt, zone),
        localEnd: local(r.endsAt, zone),
      })) ?? [];
  const fmt = new Intl.DateTimeFormat("en", {
    timeZone: zone,
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">{zone}</p>
          <h1>{meeting ? "Calendar" : "Tasks"}</h1>
        </div>
        {access.create && (
          <Button onClick={() => open("New " + noun)}>+ New {noun}</Button>
        )}
      </div>
      {(client || lead) && (
        <Link href={meeting ? "/calendar" : "/tasks"}>
          Clear linked record filter
        </Link>
      )}
      <Card className="stack">
        <div className="row">
          <Search
            label={"Search " + noun + "s"}
            value={q}
            maxLength={100}
            onChange={(e) => {
              setPages([]);
              setQ(e.target.value);
            }}
          />
          {meeting ? (
            <Tabs
              label="Calendar view"
              options={["Week", "Month", "Upcoming"]}
              value={view}
              onChange={(v) => {
                setPages([]);
                setView(v);
              }}
            />
          ) : (
            <>
              <Select
                label="Status"
                value={status}
                onChange={(e) => {
                  setPages([]);
                  setStatus(e.target.value);
                }}
              >
                <option value="">All statuses</option>
                {options(statuses)}
              </Select>
              <Select
                label="Priority"
                value={priority}
                onChange={(e) => {
                  setPages([]);
                  setPriority(e.target.value);
                }}
              >
                <option value="">All priorities</option>
                {options(priorities)}
              </Select>
              {access.read === "ALL" && (
                <Tabs
                  label="Assignment"
                  value={mine}
                  options={["All", "Mine"]}
                  onChange={(v) => {
                    setPages([]);
                    setMine(v);
                  }}
                />
              )}
            </>
          )}
        </div>
        {meeting && view !== "Upcoming" && (
          <>
            <div className="page-head">
              <h2>
                {month
                  ? start.toLocaleString("en", {
                      month: "long",
                      year: "numeric",
                    })
                  : start.toLocaleString("en") +
                    " – " +
                    end.subtract({ days: 1 }).toLocaleString("en")}
              </h2>
              <div className="row">
                <Button variant="secondary" onClick={() => jump(-1)}>
                  Previous
                </Button>
                <Button variant="dark" onClick={() => jump(0)}>
                  Today
                </Button>
                <Button variant="secondary" onClick={() => jump(1)}>
                  Next
                </Button>
              </div>
            </div>
            {data && (
              <div
                className="schedule-track"
                role="region"
                aria-label="Calendar"
                tabIndex={0}
              >
                <div className="schedule-grid">
                  {Array.from(
                    { length: month ? start.daysInMonth : 7 },
                    (_, i) => {
                      const day = start.add({ days: i });
                      return (
                        <div
                          key={i}
                          className="schedule-day"
                          style={{ gridColumn: day.dayOfWeek }}
                        >
                          <strong
                            aria-current={
                              day.equals(today) ? "date" : undefined
                            }
                          >
                            {day.toLocaleString("en", {
                              weekday: "short",
                              day: "numeric",
                            })}
                          </strong>
                          {meetings
                            .filter(
                              (r) =>
                                r.localStart.slice(0, 10) <= day.toString() &&
                                r.localEnd > day.toString() + "T00:00",
                            )
                            .map((r) => (
                              <button
                                type="button"
                                className="event"
                                key={r.id}
                                data-status={r.status}
                                onClick={() =>
                                  document.getElementById(r.id)?.focus()
                                }
                              >
                                {r.localStart.slice(11)} · {r.title}{" "}
                                {r.status !== "SCHEDULED" && label(r.status)}
                              </button>
                            ))}
                        </div>
                      );
                    },
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </Card>
      {error && !dialog && <InlineAlert>{error}</InlineAlert>}
      {loadError ? (
        <InlineAlert>
          {loadError}{" "}
          <Button variant="secondary" onClick={reload}>
            Retry
          </Button>
        </InlineAlert>
      ) : !data ? (
        <Skeleton />
      ) : (
        <Card>
          <h2>
            {meeting
              ? view === "Upcoming"
                ? "Upcoming and ongoing"
                : "Meetings"
              : "Task list"}
          </h2>
          {!data.items.length && (
            <EmptyState title={"No " + noun + "s found"} />
          )}
          {data.items.map((r) => {
            const edit = r.allowedActions.includes("edit"),
              item = "startsAt" in r;
            const due =
              !item &&
              r.dueAt &&
              r.status !== "DONE" &&
              Date.parse(r.dueAt) < now.epochMilliseconds;
            return (
              <DataRow key={r.id}>
                <div className="schedule-record" tabIndex={-1} id={r.id}>
                  <strong>{r.title}</strong>
                  <span>
                    {item
                      ? fmt.formatRange(
                          new Date(r.startsAt),
                          new Date(r.endsAt),
                        )
                      : r.dueAt
                        ? "Due " + fmt.format(new Date(r.dueAt))
                        : "No deadline"}
                  </span>
                  <span className="muted">
                    {(item ? r.organizer : r.assignee).displayName}
                  </span>
                  {r.clientId && (
                    <Link href={"/clients/" + r.clientId}>View client</Link>
                  )}
                  {r.leadId && (
                    <Link href={"/leads/" + r.leadId}>View lead</Link>
                  )}
                </div>
                <div className="row">
                  <Badge
                    tone={
                      ["DONE", "COMPLETED"].includes(r.status) ? "mint" : "lav"
                    }
                  >
                    {label(r.status)}
                  </Badge>
                  {!item && (
                    <Badge
                      tone={
                        r.priority === "URGENT"
                          ? "danger"
                          : r.priority === "HIGH"
                            ? "peach"
                            : "neutral"
                      }
                    >
                      {label(r.priority)}
                    </Badge>
                  )}
                  {due && <Badge tone="danger">Overdue</Badge>}
                  {item &&
                    r.status === "SCHEDULED" &&
                    Date.parse(r.startsAt) > now.epochMilliseconds &&
                    Date.parse(r.startsAt) - now.epochMilliseconds <=
                      900000 && <Badge tone="lime">Starting soon</Badge>}
                </div>
                <div className="row">
                  {edit && (
                    <Button
                      variant="secondary"
                      disabled={pending}
                      onClick={() => open("Edit " + noun, r)}
                    >
                      Edit
                    </Button>
                  )}
                  {edit && item && (
                    <Button
                      variant="secondary"
                      disabled={pending}
                      onClick={() => open("Cancel meeting", r)}
                    >
                      Cancel
                    </Button>
                  )}
                  {edit &&
                    (!item ||
                      Date.parse(r.startsAt) <= now.epochMilliseconds) && (
                      <Button
                        disabled={pending}
                        onClick={() =>
                          change(r, {
                            status:
                              r.status === "DONE"
                                ? "TODO"
                                : item
                                  ? "COMPLETED"
                                  : "DONE",
                          })
                        }
                      >
                        {r.status === "DONE" ? "Reopen" : "Complete"}
                      </Button>
                    )}
                  {r.allowedActions.includes("archive") && (
                    <Button
                      variant="ghost"
                      disabled={pending}
                      onClick={() => open("Archive " + noun, r)}
                    >
                      Archive
                    </Button>
                  )}
                </div>
              </DataRow>
            );
          })}
          {(pages.length > 0 || data.nextCursor) && (
            <div className="row">
              <Button
                variant="secondary"
                disabled={!pages.length}
                onClick={() => setPages(pages.slice(0, -1))}
              >
                Previous page
              </Button>
              <span>Page {pages.length + 1}</span>
              <Button
                variant="secondary"
                disabled={!data.nextCursor}
                onClick={() => setPages([...pages, data.nextCursor!])}
              >
                Next page
              </Button>
            </div>
          )}
        </Card>
      )}
      <Dialog
        open={Boolean(dialog)}
        title={dialog}
        onClose={() => {
          if (!pending) setDialog("");
        }}
      >
        {dialog.startsWith("Archive") || dialog === "Cancel meeting" ? (
          <div className="stack">
            <p>
              {dialog} “{current?.title}”?
            </p>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() =>
                change(
                  current,
                  { status: "CANCELLED" },
                  dialog.startsWith("Archive"),
                )
              }
            >
              {dialog}
            </Button>
          </div>
        ) : (
          <Editor
            resource={resource}
            row={current}
            pending={pending}
            client={client}
            lead={lead}
            save={(body) => change(current, body)}
          />
        )}
        {error && <InlineAlert>{error}</InlineAlert>}
      </Dialog>
      <Toast message={notice} onClose={() => setNotice("")} />
    </div>
  );
}
