"use client";

import { useState } from "react";
import {
  employee,
  modules,
  scopes,
  type Grants,
  type MembershipDTO,
} from "@/contracts/access";
import { api, label, useData, useViewer } from "@/features/shared";
import {
  Badge,
  Button,
  Card,
  DataRow,
  Dialog,
  InlineAlert,
  Input,
  Select,
  Skeleton,
  Toast,
} from "@/components/ui";

function Permissions({ initial }: { initial: Grants }) {
  return (
    <>
      <label>
        <input
          type="checkbox"
          name="reports"
          defaultChecked={initial.reports}
        />{" "}
        Reports
      </label>
      {modules.map((key) => {
        const p = initial[key];
        return (
          <fieldset key={key} className="stack">
            <legend>{label(key)}</legend>
            <div className="row">
              {(["read", "edit"] as const).map((k) => (
                <Select
                  key={k}
                  label={label(k)}
                  name={key + k}
                  defaultValue={p[k]}
                >
                  {scopes.map((s) => (
                    <option key={s} value={s}>
                      {label(s)}
                    </option>
                  ))}
                </Select>
              ))}
            </div>
            <div className="row">
              {(["create", "assign", "archive", "convert"] as const).map((k) =>
                k === "convert" && key !== "leads" ? null : (
                  <label key={k}>
                    <input
                      type="checkbox"
                      name={key + k}
                      defaultChecked={p[k]}
                    />{" "}
                    {label(k)}
                  </label>
                ),
              )}
            </div>
          </fieldset>
        );
      })}
      <small>
        Editing needs matching visibility. Assignment requires editing all
        records. Conversion requires client creation.
      </small>
    </>
  );
}

function permissions(fields: FormData) {
  return {
    ...Object.fromEntries(
      modules.map((key) => [
        key,
        {
          read: fields.get(key + "read"),
          edit: fields.get(key + "edit"),
          create: fields.has(key + "create"),
          assign: fields.has(key + "assign"),
          archive: fields.has(key + "archive"),
          convert: fields.has(key + "convert"),
        },
      ]),
    ),
    reports: fields.has("reports"),
  };
}

export default function Settings({
  zones,
  currencies,
}: {
  zones: string[];
  currencies: string[];
}) {
  const viewer = useViewer();
  const { data, error, reload } = useData<MembershipDTO[]>("memberships");
  const [target, edit] = useState<MembershipDTO | "invite" | null>(null);
  const [url, setUrl] = useState("");
  const [alert, warn] = useState("");
  const [busy, wait] = useState(false);
  const [toast, notify] = useState("");
  const member = target && target !== "invite" ? target : null;
  const [role, change] = useState("EMPLOYEE");
  function close() {
    edit(null);
    warn("");
    setUrl("");
  }
  async function save(action: () => Promise<unknown>) {
    wait(true);
    warn("");
    try {
      await action();
      reload();
      notify("Changes saved");
    } catch (e) {
      warn(e instanceof Error ? e.message : "Unable to save. Retry.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Team & access</h1>
          <p>Manage membership and workspace preferences.</p>
        </div>
        {viewer.preview ? (
          <Badge tone="lav">Sample team · Invitations off</Badge>
        ) : (
          <Button
            onClick={() => {
              change("EMPLOYEE");
              warn("");
              edit("invite");
            }}
          >
            Invite member
          </Button>
        )}
      </div>
      <Card>
        <h2>Workspace members</h2>
        {error ? (
          <InlineAlert>
            {error} <Button onClick={reload}>Retry</Button>
          </InlineAlert>
        ) : !data ? (
          <Skeleton />
        ) : (
          data.map((m) => (
            <DataRow key={m.id}>
              <div>
                <strong>
                  {m.name ?? "Pending invitation"}{" "}
                  {m.id === viewer.id ? "(you)" : ""}
                </strong>
                <p>{m.email}</p>
              </div>
              <div className="row">
                <Badge tone={m.status === "ACTIVE" ? "mint" : "neutral"}>
                  {label(m.status)}
                </Badge>
                {label(m.role)}
                {m.id !== viewer.id && (
                  <Button
                    variant="secondary"
                    aria-label={"Manage " + m.email}
                    onClick={() => {
                      change(m.role);
                      warn("");
                      edit(m);
                    }}
                  >
                    Manage
                  </Button>
                )}
              </div>
            </DataRow>
          ))
        )}
      </Card>
      <Card className="stack">
        <h2>Workspace preferences</h2>
        {viewer.preview ? (
          <p>
            {viewer.agency.timeZone} · {viewer.agency.currency} · Sample
            workspace
          </p>
        ) : (
          <>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                const values = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                if (confirm("Update preferences for the entire workspace?"))
                  save(async () => {
                    await api("settings", "PATCH", values);
                    location.reload();
                  });
              }}
            >
              <Select
                name="timeZone"
                label="Time zone"
                defaultValue={viewer.agency.timeZone}
              >
                {zones.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
              <Select
                name="currency"
                label="Currency"
                defaultValue={viewer.agency.currency}
              >
                {currencies.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
              <Button type="submit" disabled={busy}>
                Save preferences
              </Button>
            </form>
            <small>Currency locks after the first lead.</small>
          </>
        )}
      </Card>
      {!target && alert && <InlineAlert>{alert}</InlineAlert>}
      <Dialog
        open={!!target}
        title={
          url
            ? "Invitation created"
            : member
              ? "Manage access"
              : "Invite member"
        }
        onClose={() => {
          if (!busy) close();
        }}
      >
        {url ? (
          <div className="stack">
            <p>
              Copy this private link now and share it only with the intended
              recipient. It expires in 48 hours. No email was sent.
            </p>
            <Input
              label="One-time invitation"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
            />
            <Button onClick={close}>Done</Button>
          </div>
        ) : (
          target && (
            <form
              className="stack"
              key={member?.id ?? "invite"}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const grants =
                  role === "ADMIN"
                    ? (member?.grants ?? employee)
                    : permissions(f);
                const invitation = !member || !member.name;
                if (
                  !confirm(
                    invitation
                      ? "Create a private invitation and invalidate any previous link?"
                      : "Apply these access changes immediately?",
                  )
                )
                  return;
                save(async () => {
                  if (invitation)
                    setUrl(
                      (
                        await api<{ url: string }>(
                          "memberships/invite",
                          "POST",
                          { email: f.get("email"), role, grants },
                        )
                      ).url,
                    );
                  else {
                    await api("memberships/" + member.id, "PATCH", {
                      role,
                      grants,
                      status: f.get("status"),
                    });
                    close();
                  }
                });
              }}
            >
              <Input
                label="Email"
                name="email"
                type="email"
                required
                defaultValue={member?.email}
                readOnly={!!member}
              />
              <Select
                label="Role"
                value={role}
                onChange={(e) => change(e.target.value)}
              >
                <option value="EMPLOYEE">Employee</option>
                <option value="ADMIN">Administrator</option>
              </Select>
              {member?.name && (
                <Select
                  label="Status"
                  name="status"
                  defaultValue={member.status}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </Select>
              )}
              {role === "ADMIN" ? (
                <p>
                  Administrators have full workspace access, including
                  membership and permissions.
                </p>
              ) : (
                <Permissions initial={member?.grants ?? employee} />
              )}
              {alert && <InlineAlert>{alert}</InlineAlert>}
              <Button type="submit" disabled={busy}>
                {busy
                  ? "Saving…"
                  : member?.name
                    ? "Save access"
                    : "Create invitation"}
              </Button>
              {member?.status === "INVITED" && (
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => {
                    if (confirm("Revoke this invitation?"))
                      save(async () => {
                        await api("memberships/" + member.id, "PATCH", {
                          status: "INACTIVE",
                        });
                        close();
                      });
                  }}
                >
                  Revoke invitation
                </Button>
              )}
            </form>
          )
        )}
      </Dialog>
      <Toast message={toast} onClose={() => notify("")} />
    </div>
  );
}
