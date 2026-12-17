"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ActivityList,
  Avatar,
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
  StageBadge,
  Table,
  Tabs,
  Toast,
} from "@/components/ui";
import type {
  LeadDTO,
  ClientDTO,
  ActivityDTO,
  ContactDTO,
  AppointmentDTO,
  Page,
  Person,
} from "@/contracts/crm";
import { useViewer, useData, api, money, label } from "./shared";
import "@/styles/pipeline.css";

type Section = "leads" | "clients";
type Entry = LeadDTO | ClientDTO;
const stages = ["NEW", "QUALIFIED", "PROPOSAL", "WON", "LOST"];
const title = (item: Entry) => ("company" in item ? item.company : item.name);
const text = (fields: FormData, key: string) =>
  String(fields.get(key) ?? "").trim();

function Action({
  name,
  submit = "Confirm",
  children,
  save,
  danger = false,
  primary = false,
  initial = false,
  onDismiss,
}: {
  name: string;
  submit?: string;
  children: ReactNode;
  save: (fields: FormData) => Promise<void>;
  danger?: boolean;
  primary?: boolean;
  initial?: boolean;
  onDismiss?: () => void;
}) {
  const [open, setOpen] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function close() {
    setOpen(false);
    setError("");
  }
  return (
    <>
      <Button
        variant={danger ? "danger" : primary ? "primary" : "secondary"}
        onClick={() => setOpen(true)}
      >
        {name}
      </Button>
      <Dialog
        title={name}
        open={open}
        onClose={() => {
          if (!busy) {
            close();
            onDismiss?.();
          }
        }}
      >
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            setBusy(true);
            setError("");
            try {
              await save(new FormData(event.currentTarget));
              close();
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "Save failed. Try again.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {children}
          {error && <InlineAlert>{error}</InlineAlert>}
          <Button
            type="submit"
            variant={danger ? "danger" : "primary"}
            disabled={busy}
          >
            {busy ? "Saving…" : submit}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

function Editor({
  section,
  entry,
  initial,
  saved,
}: {
  section: Section;
  entry?: Entry;
  initial?: boolean;
  saved: (entry: Entry) => void;
}) {
  const {
    agency: { currency },
  } = useViewer();
  const digits =
    new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2;
  const lead = section === "leads",
    noun = lead ? "lead" : "client";
  const old = entry && "company" in entry ? entry : undefined;
  return (
    <Action
      name={(entry ? "Edit " : "New ") + noun}
      primary={!entry}
      initial={initial}
      onDismiss={() => {
        if (initial) window.history.replaceState(null, "", "/" + section);
      }}
      submit={entry ? "Save changes" : "Create " + noun}
      save={async (fields) => {
        const company = text(fields, "company"),
          service = text(fields, "service");
        if (!company || (lead && !service))
          throw Error("Enter a company and any required service.");
        const amount = text(fields, "value");
        if (
          lead &&
          !new RegExp(
            "^\\d+" + (digits ? "(?:\\.\\d{1," + digits + "})?" : "") + "$",
          ).test(amount)
        )
          throw Error("Use up to " + digits + " decimal places.");
        const body = lead
          ? {
              company,
              service,
              source: text(fields, "source"),
              email: text(fields, "email") || null,
              valueMinor: Math.round(Number(amount) * 10 ** digits),
            }
          : { name: company, service: service || null };
        const result = await api<Entry>(
          section + (entry ? "/" + entry.id : ""),
          entry ? "PATCH" : "POST",
          body,
        );
        saved(result);
      }}
    >
      <Input
        label="Company"
        name="company"
        required
        maxLength={160}
        defaultValue={entry && title(entry)}
      />
      <Input
        label="Service"
        name="service"
        required={lead}
        maxLength={160}
        defaultValue={entry?.service ?? ""}
      />
      {lead && (
        <>
          <Input
            label="Source"
            name="source"
            required
            maxLength={160}
            defaultValue={old?.source}
          />
          <Input
            label="Email (optional)"
            type="email"
            name="email"
            maxLength={254}
            defaultValue={old?.email ?? ""}
          />
          <Input
            label={"Value (" + currency + ")"}
            inputMode="decimal"
            name="value"
            required
            defaultValue={
              old ? (old.valueMinor / 10 ** digits).toFixed(digits) : undefined
            }
          />
        </>
      )}
    </Action>
  );
}

function Retry({ error, reload }: { error: string; reload: () => void }) {
  return (
    <InlineAlert>
      {error}{" "}
      <Button variant="secondary" onClick={reload}>
        Retry
      </Button>
    </InlineAlert>
  );
}

function Owners({
  section,
  current,
  filter,
}: {
  section: Section;
  current?: Person;
  filter?: (id: string) => void;
}) {
  const me = useViewer();
  const assign = me.grants[section].assign;
  const { data, error, reload } = useData<Page<Person>>(
    assign ? "assignees?module=" + section : null,
  );
  if (error) return <Retry error={error} reload={reload} />;
  if (assign && !data) return <Skeleton />;
  const options = data?.items ?? [{ id: me.id, displayName: "Me" }];
  return (
    <Select
      label="Owner"
      name="ownerId"
      defaultValue={current?.id ?? ""}
      required={!filter}
      onChange={(e) => filter?.(e.target.value)}
    >
      {filter && <option value="">All owners</option>}
      {current && !options.some((p) => p.id === current.id) && (
        <option disabled value={current.id}>
          {current.displayName} (unavailable)
        </option>
      )}
      {options.map((person) => (
        <option key={person.id} value={person.id}>
          {person.displayName}
        </option>
      ))}
    </Select>
  );
}

function usePage<T>(path: string) {
  const [history, setHistory] = useState<string[]>([]);
  const cursor = history.at(-1);
  const result = useData<Page<T>>(
    path + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
  );
  const next = result.data?.nextCursor;
  return {
    ...result,
    pager:
      next || cursor ? (
        <div className="row">
          <Button
            variant="secondary"
            disabled={!cursor}
            onClick={() => setHistory(history.slice(0, -1))}
          >
            Previous
          </Button>
          <span>Page {history.length + 1}</span>
          <Button
            variant="secondary"
            disabled={!next}
            onClick={() => next && setHistory([...history, next])}
          >
            Next
          </Button>
        </div>
      ) : null,
  };
}

export function Directory({ section }: { section: Section }) {
  const viewer = useViewer();
  const router = useRouter();
  const params = useSearchParams();
  const lead = section === "leads";
  const permissions = viewer.grants[section];
  const [mode, setMode] = useState<"Board" | "Table">("Board");
  const [filters, setFilters] = useState<Record<string, string>>({
    q: params.get("q") ?? "",
  });
  const set = (key: string, value: string) =>
    setFilters({ ...filters, [key]: value });
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value) query.set(key, value);
  const path = section + "?" + query;
  if (permissions.read === "NONE")
    return <InlineAlert>Access denied.</InlineAlert>;
  return (
    <div className="stack">
      <div className="page-head">
        <h1>{lead ? "Leads" : "Clients"}</h1>
        <div className="row">
          {lead && (
            <Tabs
              label="Lead view"
              options={["Board", "Table"]}
              value={mode}
              onChange={setMode}
            />
          )}
          {permissions.create && (
            <Editor
              section={section}
              initial={params.get("new") === "1"}
              saved={(e) => {
                const url = "/" + section + "/" + e.id;
                if (params.get("new") === "1") router.replace(url);
                else router.push(url);
              }}
            />
          )}
        </div>
      </div>
      <Card className="row">
        <Search
          label={"Search " + section}
          maxLength={100}
          value={filters.q}
          onChange={(e) => set("q", e.target.value)}
          placeholder={
            lead ? "Company, service, email…" : "Company or service…"
          }
        />
        {lead && (
          <Select label="Stage" onChange={(e) => set("stage", e.target.value)}>
            <option value="">All stages</option>
            {stages.map((s) => (
              <option value={s} key={s}>
                {label(s)}
              </option>
            ))}
          </Select>
        )}
        {permissions.read === "ALL" && (
          <Owners section={section} filter={(id) => set("ownerId", id)} />
        )}
        <Select label="Sort by" onChange={(e) => set("sort", e.target.value)}>
          <option value="createdAt">Date added</option>
          <option value={lead ? "company" : "name"}>Company</option>
          {lead && <option value="valueMinor">Value</option>}
        </Select>
        <Select
          label="Order"
          onChange={(e) => set("direction", e.target.value)}
        >
          <option value="desc">Descending</option>
          <option value="asc">Ascending</option>
        </Select>
      </Card>
      <Results
        key={path}
        path={path}
        section={section}
        stage={filters.stage}
        board={lead && mode === "Board"}
      />
    </div>
  );
}

function Results({
  path,
  section,
  stage,
  board,
}: {
  path: string;
  section: Section;
  stage?: string;
  board: boolean;
}) {
  const { data, error, reload, pager } = usePage<Entry>(path);
  const {
    agency: { currency },
  } = useViewer();
  if (error) return <Retry error={error} reload={reload} />;
  if (!data) return <Skeleton />;
  if (!data.items.length)
    return (
      <EmptyState title={"No " + section + " found"}>
        Try another filter or add a record.
      </EmptyState>
    );
  return (
    <>
      {board ? (
        <div
          className="pipeline-board"
          role="region"
          aria-label="Sales pipeline"
          tabIndex={0}
        >
          {stages
            .filter((s) => !stage || s === stage)
            .map((s) => {
              const rows = data.items.filter(
                (row): row is LeadDTO => "stage" in row && row.stage === s,
              );
              return (
                <section key={s} className="stack pipeline-lane">
                  <div className="page-head">
                    <StageBadge stage={s} />
                    <span className="muted">{rows.length}</span>
                  </div>
                  {rows.map((row) => (
                    <Link
                      className="card stack pipeline-tile"
                      href={"/leads/" + row.id}
                      key={row.id}
                    >
                      <div>
                        <h3>{row.company}</h3>
                        <p className="muted">{row.service}</p>
                      </div>
                      <strong>{money(row.valueMinor, currency)}</strong>
                      <div className="row">
                        <Avatar name={row.owner.displayName} />
                        {row.owner.displayName}
                      </div>
                    </Link>
                  ))}
                  {!rows.length && <p className="muted">No leads</p>}
                </section>
              );
            })}
        </div>
      ) : (
        <Card>
          <Table label={label(section)}>
            <thead>
              <tr>
                <th>Company</th>
                <th>Service</th>
                {section === "leads" && (
                  <>
                    <th>Stage</th>
                    <th>Value</th>
                  </>
                )}
                <th>Owner</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr key={row.id}>
                  <td>
                    <Link href={"/" + section + "/" + row.id}>
                      <strong>{title(row)}</strong>
                    </Link>
                  </td>
                  <td>{row.service || "—"}</td>
                  {"stage" in row && (
                    <>
                      <td>
                        <StageBadge stage={row.stage} />
                      </td>
                      <td>{money(row.valueMinor, currency)}</td>
                    </>
                  )}
                  <td>{row.owner.displayName}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      {board && pager && (
        <p className="muted">Stage counts reflect this page.</p>
      )}
      {pager}
    </>
  );
}

function Archive({
  path,
  name,
  done,
}: {
  path: string;
  name: string;
  done: () => void;
}) {
  return (
    <Action
      danger
      name="Archive"
      submit="Confirm archive"
      save={async () => {
        await api(path, "DELETE");
        done();
      }}
    >
      <p>Archive {name}? This removes the record from active lists.</p>
    </Action>
  );
}

function ContactEditor({
  clientId,
  contact,
  done,
}: {
  clientId: string;
  contact?: ContactDTO;
  done: () => void;
}) {
  return (
    <Action
      name={contact ? "Edit contact" : "Add contact"}
      submit="Save contact"
      save={async (fields) => {
        const email = text(fields, "email") || null,
          phone = text(fields, "phone") || null;
        if (!email && !phone)
          throw Error("Enter a phone number or an email address.");
        const data = { email, phone, name: text(fields, "name") };
        if (contact) await api("contacts/" + contact.id, "PATCH", data);
        else await api("contacts", "POST", { ...data, clientId });
        done();
      }}
    >
      <Input
        label="Name"
        name="name"
        defaultValue={contact?.name}
        required
        maxLength={160}
      />
      <p className="muted">Provide an email address or phone number.</p>
      <Input
        label="Email"
        name="email"
        type="email"
        defaultValue={contact?.email ?? ""}
        maxLength={254}
      />
      <Input
        label="Phone"
        name="phone"
        type="tel"
        defaultValue={contact?.phone ?? ""}
        maxLength={160}
      />
    </Action>
  );
}

function Related<T extends { id: string }>({
  heading,
  path,
  action,
  children,
}: {
  heading: string;
  path: string;
  action?: ReactNode;
  children: (item: T) => ReactNode;
}) {
  const { data, error, reload, pager } = usePage<T>(path);
  return (
    <Card className="stack">
      <div className="page-head">
        <h2>{heading}</h2>
        {action}
      </div>
      {error ? (
        <Retry error={error} reload={reload} />
      ) : !data ? (
        <Skeleton />
      ) : !data.items.length ? (
        <p className="muted">Nothing here yet.</p>
      ) : (
        <ActivityList>
          {data.items.map((item) => (
            <li key={item.id}>{children(item)}</li>
          ))}
        </ActivityList>
      )}
      {pager}
    </Card>
  );
}

export function Details({ section, id }: { section: Section; id: string }) {
  const router = useRouter();
  const viewer = useViewer();
  const path = section + "/" + encodeURIComponent(id);
  const { data: entry, error, reload } = useData<Entry>(path);
  const [notice, setNotice] = useState("");

  function saved() {
    setNotice("Changes saved.");

    reload();
  }
  const back = <Link href={"/" + section}>← All {section}</Link>;
  if (error)
    return (
      <div className="stack">
        {back}
        <Retry error={error} reload={reload} />
      </div>
    );
  if (!entry) return <Skeleton />;
  const can = (action: string) => entry.allowedActions.includes(action);
  const lead = "company" in entry ? entry : null;
  const link = lead ? { leadId: id } : { clientId: id };
  const query = lead ? "?leadId=" + id : "?clientId=" + id;
  const timestamp = (instant: string) =>
    new Date(instant).toLocaleString("en-US", {
      timeZone: viewer.agency.timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    });
  const next =
    lead?.stage === "NEW"
      ? "QUALIFIED"
      : lead?.stage === "QUALIFIED"
        ? "PROPOSAL"
        : null;
  return (
    <div className="stack pipeline-details">
      <div>{back}</div>
      <div className="page-head">
        <h1>{title(entry)}</h1>
        <div className="row">
          {can("edit") && (
            <Editor section={section} entry={entry} saved={saved} />
          )}
          {can("assign") && (
            <Action
              name="Assign owner"
              submit="Save owner"
              save={async (fields) => {
                const ownerId = text(fields, "ownerId");
                if (!ownerId) throw Error("Choose an active owner.");
                await api(path, "PATCH", { ownerId });
                saved();
              }}
            >
              <Owners section={section} current={entry.owner} />
            </Action>
          )}
          {can("archive") && (
            <Archive
              name={title(entry)}
              path={path}
              done={() => router.replace("/" + section)}
            />
          )}
        </div>
      </div>
      <Card className="stack">
        <div className="page-head">
          <div className="row">
            <Avatar name={entry.owner.displayName} />
            <strong>{entry.owner.displayName}</strong> · Owner
          </div>
          {lead && (
            <div className="row">
              <StageBadge stage={lead.stage} />
              <h2>{money(lead.valueMinor, viewer.agency.currency)}</h2>
            </div>
          )}
        </div>
        <div className="grid">
          <div>
            <div className="eyebrow">Service</div>
            {entry.service || "Unspecified"}
          </div>
          <div>
            <div className="eyebrow">Added</div>
            {timestamp(entry.createdAt)}
          </div>
          {lead && (
            <>
              <div>
                <div className="eyebrow">Source</div>
                {lead.source}
              </div>
              {lead.email && (
                <div>
                  <div className="eyebrow">Email</div>
                  {lead.email}
                </div>
              )}
            </>
          )}
        </div>
        {lead?.lostReason && <p>Lost · {lead.lostReason}</p>}
        {lead?.clientId && (
          <Link href={"/clients/" + lead.clientId}>View linked client →</Link>
        )}
        {can("stage") && (
          <div className="row">
            {next && (
              <Action
                name={next === "QUALIFIED" ? "Qualify" : "Send to proposal"}
                primary
                save={async () => {
                  await api(path + "/stage", "POST", { stage: next });
                  saved();
                }}
              >
                <p>
                  Move {title(entry)} to {label(next)}?
                </p>
              </Action>
            )}
            {can("convert") && (
              <Action
                name="Convert to client"
                primary
                save={async () => {
                  const { client } = await api<{ client: ClientDTO }>(
                    path + "/convert",
                    "POST",
                    {},
                  );
                  router.push("/clients/" + client.id);
                }}
              >
                <p>
                  Mark {title(entry)} as won and create a linked client? This
                  closes the lead permanently.
                </p>
              </Action>
            )}
            <Action
              name="Mark lost"
              submit="Confirm loss"
              save={async (fields) => {
                await api(path + "/stage", "POST", {
                  stage: "LOST",
                  lostReason: text(fields, "lostReason"),
                });
                saved();
              }}
            >
              <p>This closes the lead permanently.</p>
              <Input
                label="Reason for loss"
                name="lostReason"
                required
                maxLength={4000}
              />
            </Action>
          </div>
        )}
      </Card>
      <div className="grid">
        <div className="stack">
          {!lead && (
            <Related<ContactDTO>
              heading="Contacts"
              path={"contacts" + query}
              action={
                can("edit") && <ContactEditor clientId={id} done={saved} />
              }
            >
              {(person) => (
                <div className="stack">
                  <div>
                    <strong>{person.name}</strong>
                    <p>{person.email}</p>
                    <p>{person.phone}</p>
                  </div>
                  <div className="row">
                    {person.allowedActions.includes("edit") && (
                      <ContactEditor
                        clientId={id}
                        contact={person}
                        done={saved}
                      />
                    )}
                    {person.allowedActions.includes("archive") && (
                      <Archive
                        name={person.name}
                        path={"contacts/" + person.id}
                        done={saved}
                      />
                    )}
                  </div>
                </div>
              )}
            </Related>
          )}
          {!lead && viewer.grants.leads.read !== "NONE" && (
            <Related<LeadDTO> heading="Linked leads" path={"leads" + query}>
              {(item) => (
                <DataRow>
                  <Link href={"/leads/" + item.id}>{item.company}</Link>
                  <StageBadge stage={item.stage} />
                </DataRow>
              )}
            </Related>
          )}
          {viewer.grants.appointments.read !== "NONE" && (
            <Related<AppointmentDTO>
              heading="Meetings"
              path={"appointments" + query}
            >
              {(item) => (
                <>
                  <DataRow>
                    <strong>{item.title}</strong>
                    <Badge>{label(item.status)}</Badge>
                  </DataRow>
                  <p className="muted">
                    {timestamp(item.startsAt)} · {item.organizer.displayName}
                  </p>
                </>
              )}
            </Related>
          )}
        </div>
        <Related<ActivityDTO>
          heading="Activity"
          path={"activities" + query}
          action={
            can("note") && (
              <Action
                name="Add note"
                submit="Save note"
                save={async (fields) => {
                  await api("activities", "POST", {
                    ...link,
                    text: text(fields, "text"),
                  });
                  saved();
                }}
              >
                <label className="field">
                  Note
                  <textarea name="text" required maxLength={4000} rows={5} />
                </label>
              </Action>
            )
          }
        >
          {(event) => (
            <>
              <p>{event.text}</p>
              <small className="muted">
                {event.actor.displayName} · {timestamp(event.createdAt)}
              </small>
            </>
          )}
        </Related>
      </div>
      <Toast message={notice} onClose={() => setNotice("")} />
    </div>
  );
}
