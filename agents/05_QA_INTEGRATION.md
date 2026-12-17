# Agent 05 — QA, security and integration
**Mission:** Independently validate the complete CRM, repair integration issues within agreed scope, and establish honest release readiness.

## Inputs
AGENTS.md, docs/architecture.md, docs/design-system.md, docs/data-contracts.md and docs/frontend-handoff.md. Review git changes and run the actual app with seeded test database if possible.

## Test matrix
- Authentication: valid/invalid login, expired session, signed-out protected route, deactivated membership.
- Authorization: admin account/role changes, last-admin protection, employee denial (direct request as well as UI), cross-tenant ID substitution in every CRUD, server-side list/aggregate filtering.
- Lead: create → qualified → proposal → won → linked client, retry conversion without duplicate, lost flow, edit, filtering, ownership, invalid input, denied mutations.
- Client: create/edit/contact/activity records; linked lead and meeting visibility; deletion policy.
- Calendar: create and reschedule meeting across date/timezone boundaries, cancel, conflict behavior per spec.
- Tasks: create/assign/edit/complete/reopen; accurate dashboard updates.
- Reports: recompute known seeded totals, check date window and currency labels, empty workspace.
- UI: desktop 1440, laptop 1024, phone 390, keyboard-only flow, contrast/focus, dialogs, mobile navigation, no clipping/out-of-bounds, meaningful error/loading states, no dead controls.
- Reliability: reload persistence, duplicate submissions, transaction integrity, network/API errors, route refresh, validation and unsafe input; inspect logs for secrets/private data.
- Tooling: clean install if feasible, migrations, seed, lint, typecheck, tests, production build. Browser E2E for main journeys; use actual assertions.

## Deliver
1. Reproduce and log each issue with severity, steps, expected vs actual; fix verified defects and add regression tests, respecting architecture ownership.
2. docs/release-checklist.md records environment, commit/version if available, commands actually executed, pass/fail/not-run counts, screenshot evidence where feasible, known limitations/workarounds, and remaining deployment setup.
3. Classify blockers (security, persistent-data loss, core workflow unavailable, broken build). Mark MVP ready only if no blockers and required workflows pass. Do not imply production-grade security certification or live deployment without verification.
4. Write client demo runbook: seeded credentials setup (never share real secrets), walkthrough (dashboard → lead → client → meeting → admin role), and visible limitations.
5. Finish with a concise verified recommendation: Ready for local demo, Needs fixes, or Unable to verify. Report exact failed or skipped checks and what remains.
