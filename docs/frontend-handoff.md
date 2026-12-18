# Agent 03 · CRM integration

This handoff describes the optional database mode. See [sample mode](sample-mode.md) for the current default.

## Implementation

- src/app/page.tsx, login, join, src/server/session.ts, src/features/sign-in.tsx and src/styles/login.css handle session entry, workspace choice and private invitation redemption. An invitation is a one-use secret in the URL fragment. Existing users must sign in with the matching account and reopen the link.
- src/app/(workspace)/layout.tsx and src/features/{shell,shared}.tsx provide authenticated routing, scoped navigation, profile, sign-out and search. The server resolves active membership. Access changes are enforced at request time. Refresh to reload navigation after a role change. Forms call the same-origin JSON API and refetch data on success.
- /dashboard and /reports use src/features/overview.tsx and src/styles/overview.css. The selected month filters wins, meetings and task completion. Open leads, active clients and pipeline remain current snapshots. The agenda labels scheduled starts within 15 minutes of the snapshot.
- /leads, /clients and their /[id] pages use src/features/pipeline.tsx and src/styles/pipeline.css. Lists support pagination, search, owner and sorting. Board counts cover the current page. Details support editing, assignment, notes, conversions, contacts and related records according to allowedActions.
- /calendar and /tasks use src/features/schedule.tsx and src/styles/schedule.css. Week/month grids scroll locally. Upcoming, task filters and linked record pickers respect permissions. Date inputs reject skipped or ambiguous wall times. Calendar pages show at most 100 results before paging.
- /settings uses src/features/settings.tsx for admin preferences, invitations, deactivation and per-module grants. Server-rendered time zone and currency lists prevent browser locale differences.

## Verification and QA handoff

Scoped and full ESLint, TypeScript and production build passed. Node API tests passed against a migrated PostgreSQL test database. The first Chrome workflow verified login, all seven routes, lead conversion, reload and employee settings denial, then caught a hydration discrepancy. Rerun tests/ui.test.mjs through npm run test:database after rebuilding. Verify browser errors, access changes, task reopen, meetings, layout widths and confirmation focus. Record final results in release-checklist.md. No external message delivery, billing, calendar sync or live push. Use demo accounts only for demonstrations.

## iPhone symbol rendering

Added Unicode text presentation selectors in src/features/overview.tsx and clientos-ui-preview.html to keep arrows and icons monochrome. TypeScript, scoped ESLint and symbol checks passed. Verify on iPhone Safari after deployment.
