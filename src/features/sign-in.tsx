"use client";

import { useState } from "react";
import {
  Button,
  Card,
  Wordmark,
  Input,
  InlineAlert,
  Skeleton,
} from "@/components/ui";
import { api, useData } from "./shared";
import { Logout } from "./shell";
import "@/styles/login.css";

export function SignIn({
  choose = false,
  join = false,
  email,
}: {
  choose?: boolean;
  join?: boolean;
  email?: string;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const {
    data,
    error: problem,
    reload,
  } = useData<{ id: string; agency: { name: string; isDemo: boolean } }[]>(
    choose ? "workspace" : null,
  );
  async function submit(fn: () => Promise<unknown>, url: string) {
    setBusy(true);
    setError("");
    try {
      await fn();
      location.replace(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to continue.");
      setBusy(false);
    }
  }
  return (
    <main className="auth-wrap">
      <div className="auth-panel">
        <Wordmark />
        <div>
          <span className="eyebrow">Agency workspace</span>
          <h1>
            From first
            <br />
            hello to final
            <br />
            handoff.
          </h1>
        </div>
        <p>Leads, clients and the work in between.</p>
      </div>
      <Card className="stack auth-form">
        <h2>
          {choose
            ? "Your workspaces"
            : join
              ? "Join a workspace"
              : "Welcome back"}
        </h2>
        {choose ? (
          <>
            {problem ? (
              <InlineAlert>
                {problem} <Button onClick={reload}>Retry</Button>
              </InlineAlert>
            ) : !data ? (
              <Skeleton />
            ) : data.length ? (
              data.map((m) => (
                <Button
                  key={m.id}
                  disabled={busy}
                  onClick={() =>
                    submit(
                      () => api("workspace", "POST", { membershipId: m.id }),
                      "/dashboard",
                    )
                  }
                >
                  {m.agency.name}
                  {m.agency.isDemo ? " · Demo" : ""}
                </Button>
              ))
            ) : (
              <p>No active membership. Contact your administrator.</p>
            )}
            <Logout />
          </>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              if (join)
                submit(
                  () =>
                    api("invitations/accept", "POST", {
                      ...fields,
                      token: location.hash.slice(1),
                    }),
                  email ? "/login?choose=1" : "/login",
                );
              else submit(() => api("auth/sign-in/email", "POST", fields), "/");
            }}
          >
            {join && !email && (
              <Input label="Name" name="name" required maxLength={160} />
            )}
            <Input
              name="email"
              label="Work email"
              type="email"
              autoComplete="username"
              required
              defaultValue={email}
              readOnly={!!email}
            />
            {!email && (
              <Input
                name="password"
                label={join ? "Password (12 characters minimum)" : "Password"}
                type="password"
                minLength={join ? 12 : 1}
                autoComplete={join ? "new-password" : "current-password"}
                required
              />
            )}
            {join && !email && (
              <p>
                Already registered?{" "}
                <a href="/login" target="_blank" rel="noopener">
                  Sign in
                </a>
                , then reopen your invitation.
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "Please wait…" : join ? "Accept invitation" : "Sign in"}
            </Button>
          </form>
        )}
        {error && <InlineAlert>{error}</InlineAlert>}
      </Card>
    </main>
  );
}
