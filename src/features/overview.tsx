"use client";

import { useState } from "react";
import Link from "next/link";
import { Temporal } from "@js-temporal/polyfill";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chart,
  DataRow,
  EmptyState,
  Icon,
  InlineAlert,
  MetricCard,
  Skeleton,
  StageBadge,
  Table,
} from "@/components/ui";
import type { DashboardDTO, ReportDTO } from "@/contracts/crm";
import { useViewer, useData, money, label } from "@/features/shared";
import "@/styles/overview.css";

function More({ href, children }: { href: string; children: string }) {
  return (
    <Link className="overview-link" href={href}>
      {children} <span aria-hidden="true">↗︎</span>
    </Link>
  );
}

function Pipeline({
  rows,
  currency,
}: {
  rows: NonNullable<ReportDTO["pipeline"]>;
  currency: string;
}) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return (
    <Card>
      <Chart title="Sales pipeline">
        <div className="page-head">
          <span className="muted">Current stages · {currency}</span>
          <More href="/leads">All leads</More>
        </div>
        {total ? (
          <>
            <div aria-hidden="true" className="stage-track">
              {rows.map(
                (row) =>
                  row.count > 0 && (
                    <span
                      key={row.stage}
                      data-stage={row.stage}
                      style={{ flex: row.count }}
                    />
                  ),
              )}
            </div>
            <table
              className="stage-counts"
              aria-label="Current lead counts and value by stage"
            >
              <thead>
                <tr>
                  <th>Stage</th>
                  <th>Leads</th>
                  <th>Value</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.stage}>
                    <td>
                      <span data-stage={row.stage} />
                      {label(row.stage)}
                    </td>
                    <td>{row.count}</td>
                    <td>{money(row.valueMinor, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <EmptyState title="No pipeline yet">
            New leads will appear here.
          </EmptyState>
        )}
      </Chart>
    </Card>
  );
}

function AgendaArt() {
  return (
    <svg
      className="agenda-art"
      aria-hidden="true"
      viewBox="0 0 180 180"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      {Array.from({ length: 26 }, (_, i) => (
        <ellipse
          key={i}
          cx="90"
          cy="90"
          rx="28"
          ry="84"
          transform={`rotate(${(i * 180) / 26} 90 90)`}
        />
      ))}
    </svg>
  );
}

function Results({ data, month }: { data: DashboardDTO; month: string }) {
  const {
    agency: { currency, timeZone },
  } = useViewer();
  const {
    openLeads,
    activeClients,
    wonValueMinor,
    upcomingMeetings,
    pipeline,
    agenda,
    dueTasks,
    taskCompletion,
    recentLeads,
  } = data;
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone,
    day: "numeric",
    month: "short",
  });
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  });
  const timestamp = (value: string) =>
    date.format(new Date(value)) + " · " + time.format(new Date(value));
  if (
    !pipeline &&
    !taskCompletion &&
    upcomingMeetings === undefined &&
    activeClients === undefined
  ) {
    return (
      <EmptyState title="No modules available">
        Ask your administrator for workspace access.
      </EmptyState>
    );
  }
  return (
    <>
      <div className="overview-metrics">
        {upcomingMeetings !== undefined && (
          <Card className="feature agenda-summary">
            <AgendaArt />
            <div className="row">
              <Icon name="calendar" />
              <span className="eyebrow">{month}</span>
            </div>
            <h2>
              {upcomingMeetings === 0
                ? "No upcoming meetings"
                : `${upcomingMeetings} upcoming meeting${upcomingMeetings === 1 ? "" : "s"}`}
            </h2>
            <Link className="btn dark" href="/calendar">
              Open calendar <span aria-hidden="true">↗︎</span>
            </Link>
          </Card>
        )}
        {openLeads !== undefined && (
          <MetricCard label="Open leads" value={openLeads} tone="lav">
            <More href="/leads">Current pipeline</More>
          </MetricCard>
        )}
        {activeClients !== undefined && (
          <MetricCard label="Active clients" value={activeClients} tone="mint">
            <More href="/clients">Client directory</More>
          </MetricCard>
        )}
        {wonValueMinor !== undefined && (
          <MetricCard
            label="Won value"
            tone="peach"
            value={money(wonValueMinor, currency)}
          >
            <small>
              {data.wonLeads} won · {month} · {currency}
            </small>
          </MetricCard>
        )}
      </div>
      <div className="overview-panels">
        {pipeline && <Pipeline rows={pipeline} currency={currency} />}
        {agenda && (
          <Card>
            <div className="page-head">
              <h2>On the agenda</h2>
              <More href="/calendar">Calendar</More>
            </div>
            <p className="muted">
              {month} · {timeZone}
            </p>
            {!agenda.length && (
              <EmptyState title="Your calendar is clear">
                No upcoming meetings in this month.
              </EmptyState>
            )}
            {agenda.map((event) => (
              <DataRow key={event.id}>
                <time className="overview-date" dateTime={event.startsAt}>
                  {date.format(new Date(event.startsAt))}
                </time>
                <div className="overview-detail">
                  <Link
                    href={`/calendar?${new URLSearchParams({ q: event.title.slice(0, 100), start: event.startsAt })}`}
                  >
                    <strong>{event.title}</strong>
                  </Link>{" "}
                  {Date.parse(event.startsAt) - Date.parse(data.asOf) <
                    900000 && <Badge tone="peach">Starts soon</Badge>}
                  <br />
                  <small>
                    {time.format(new Date(event.startsAt))} –{" "}
                    {date.format(new Date(event.startsAt)) ===
                    date.format(new Date(event.endsAt))
                      ? time.format(new Date(event.endsAt))
                      : timestamp(event.endsAt)}
                  </small>
                </div>
              </DataRow>
            ))}
          </Card>
        )}
        {recentLeads && (
          <Card>
            <div className="page-head">
              <h2>Recent leads</h2>
              <More href="/leads">All leads</More>
            </div>
            {!recentLeads.length ? (
              <EmptyState title="No leads yet" />
            ) : (
              <Table label="Most recently created leads">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Stage</th>
                    <th>Value</th>
                    <th>Owner</th>
                  </tr>
                </thead>
                <tbody>
                  {recentLeads.map((lead) => (
                    <tr key={lead.id}>
                      <td>
                        <Link href={`/leads/${lead.id}`}>{lead.company}</Link>
                      </td>
                      <td>
                        <StageBadge stage={lead.stage} />
                      </td>
                      <td>{money(lead.valueMinor, currency)}</td>
                      <td>
                        <div className="row">
                          <Avatar name={lead.owner.displayName} />
                          {lead.owner.displayName}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        )}
        {taskCompletion && (
          <Card>
            <div className="page-head">
              <h2>Task progress</h2>
              <More href="/tasks">All tasks</More>
            </div>
            <p className="muted">Due in {month}</p>
            {taskCompletion.ratio === null ? (
              <EmptyState title="No tasks due" />
            ) : (
              <>
                <div className="page-head overview-progress">
                  <span>
                    {taskCompletion.done} of {taskCompletion.total} completed
                  </span>
                  <strong>{Math.round(taskCompletion.ratio * 100)}%</strong>
                </div>
                <progress
                  value={taskCompletion.done}
                  max={taskCompletion.total}
                  aria-label="Completed tasks"
                />
              </>
            )}
            {dueTasks?.map((task) => (
              <DataRow key={task.id}>
                <div className="overview-detail">
                  <Link
                    href={`/tasks?${new URLSearchParams({ q: task.title.slice(0, 100) })}`}
                  >
                    <strong>{task.title}</strong>
                  </Link>
                  {task.dueAt && (
                    <>
                      <br />
                      <small>{timestamp(task.dueAt)}</small>
                    </>
                  )}
                </div>
                <Badge
                  tone={
                    task.priority === "HIGH" || task.priority === "URGENT"
                      ? "peach"
                      : "neutral"
                  }
                >
                  {label(task.priority)}
                </Badge>
              </DataRow>
            ))}
          </Card>
        )}
      </div>
      <small>
        Updated {timestamp(data.asOf)} · {timeZone}. Open leads, active clients
        and pipeline show current records.
      </small>
    </>
  );
}

export function Overview({ reports = false }: { reports?: boolean }) {
  const {
    name,
    preview,
    grants,
    agency: { timeZone },
  } = useViewer();
  const [selected, setSelected] = useState<Temporal.PlainDate | null>(null);
  const path = reports ? "reports" : "dashboard";
  const query = selected
    ? `?from=${selected}&to=${selected.add({ months: 1 })}`
    : "";
  const denied = reports && !grants.reports;
  const { data, error, reload } = useData<DashboardDTO>(
    denied ? null : path + query,
  );
  if (denied)
    return (
      <InlineAlert>You do not have permission to view reports.</InlineAlert>
    );
  const from =
    selected ??
    (data &&
      // Local noon avoids crossing month boundaries if browser and server zone data differ.
      Temporal.Instant.from(data.from)
        .add({ hours: 12 })
        .toZonedDateTimeISO(timeZone)
        .toPlainDate());
  const month =
    from?.toLocaleString("en-US", { month: "long", year: "numeric" }) ?? "";
  return (
    <div className="stack overview">
      <div className="page-head">
        <h1>
          {reports ? "Reports" : `Welcome back, ${name.trim().split(/\s+/)[0]}`}
        </h1>
        {!reports && (
          <div className="row">
            {grants.tasks.create && (
              <Link className="btn secondary" href="/tasks?new=1">
                + Task
              </Link>
            )}
            {grants.appointments.create && (
              <Link className="btn secondary" href="/calendar?new=1">
                + Meeting
              </Link>
            )}
            {grants.leads.create && (
              <Link className="btn" href="/leads?new=1">
                + New lead
              </Link>
            )}
          </div>
        )}
      </div>
      {from && (
        <div className="row">
          <div className="row month-nav">
            <Button
              variant="ghost"
              aria-label="Previous month"
              onClick={() => setSelected(from.subtract({ months: 1 }))}
            >
              ←
            </Button>
            <strong aria-live="polite">{month}</strong>
            <Button
              variant="ghost"
              aria-label="Next month"
              onClick={() => setSelected(from.add({ months: 1 }))}
            >
              →
            </Button>
          </div>
          {selected && (
            <Button variant="ghost" onClick={() => setSelected(null)}>
              This month
            </Button>
          )}
        </div>
      )}
      {error ? (
        <InlineAlert>
          {error}{" "}
          <Button variant="secondary" onClick={reload}>
            Retry
          </Button>
        </InlineAlert>
      ) : !data || !from ? (
        <Skeleton />
      ) : (
        <Results data={data} month={month} />
      )}
      {preview && !reports && (
        <p className="muted">
          Sample workspace ·{" "}
          <a className="overview-link" href="https://www.sharafnaai.dev/projects/clientos">
            ClientOS case study by Sharaf Naai
          </a>
        </p>
      )}
    </div>
  );
}
