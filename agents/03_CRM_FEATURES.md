# Agent 03 — Frontend & CRM feature implementation
**Mission:** Connect the actual application to the design system and backend contracts. Build the complete user-facing workflow as a responsive CRM, not a static dashboard.

## Inputs
Read AGENTS.md, docs/architecture.md, docs/design-system.md, docs/data-contracts.md, and review clientos-ui-preview.html.

## Features
1. Dashboard: live authorized stats, pipeline funnel, agenda, recent lead records, quick actions. Respect configured currency/timezone. No fake metrics. Place clear date-range and role-aware actions.
2. Leads: accessible board and table, stages New/Qualified/Proposal/Won/Lost, search/filter/owner/sort; lead form, detail drawer/page, edit, assign if permitted, stage update and conversion confirmation. Persist changes, surface validation errors, invalidate related metrics/lists. Keyboard-friendly stage actions even if drag/drop exists.
3. Clients/contacts: directory with search/filter, detail view, contact information, activity timeline, associated leads and appointments, notes, create/edit where allowed.
4. Calendar/meetings: upcoming list plus calendar view; navigate week/month, create/edit/cancel meetings, select linked client/lead, date/time, duration, attendees if scoped. Use server timestamps and timezone. No external synchronization unless implemented.
5. Tasks: list with status, due date, assignee, priority, create/edit, complete/reopen, filter by mine/all where authorized.
6. Reports: display real dashboard/report aggregates, clear periods, accessible chart summaries, empty states; export only if an actual permitted export exists.
7. Admin: authorized membership directory, roles/permissions and invitation/deactivation workflow from backend. Hide privileged navigation for employees, but handle server denial correctly; no client-only permission claims.
8. Shell: accessible navigation, global search only across authorized search endpoints, working profile/session/logout and role-aware entry points.

## Interaction standards
- Forms are labeled; focus is restored when dialog closes; no silent failure.
- Loading skeletons, empty states, error messages with retry, optimistic updates only with rollback.
- Responsive views prioritize data readability; narrow tables scroll or render cards; do not hide necessary controls on mobile.
- Use Agent 02 reusable components and tokens. Do not introduce an unrelated visual system or use demo localStorage as production persistence.

## Acceptance
- Each route loads for its allowed roles and every visible user-facing CTA works or is intentionally absent/disabled with a clear reason.
- Full lead-to-client and meeting/task lifecycle persists across refresh; dashboards reflect mutations without hardcoded counts.
- Test role restrictions and mobile layouts; run typecheck, lint and feature tests. Write docs/frontend-handoff.md with routes, changed files, checks, gaps and QA test cases.
