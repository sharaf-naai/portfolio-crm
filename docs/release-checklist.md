# Agent 05 · Integration and demo handoff

This handoff describes the optional database mode. See [sample mode](sample-mode.md) for the current default.

**Ready for local demo** on the verified Mac. No deployment or production security certification. No known blocker in the tested local flows.

## Evidence

Verified 17 December 2026 on macOS ARM64, Node 26.15.0, npm 11.21.3, Next.js 16.5.1, PostgreSQL 17.12, Prisma 7.10.1 and local Chrome via Playwright 1.66.0. No Git metadata or commit ID. Used no-index whitespace review. Original preview and shared instructions preserved.

| Check | Outcome |
| --- | --- |
| npm ci --offline --no-audit --no-fund with a copied cache and lockfile in a fresh directory | Passed, 507 packages. Peer warnings for ESLint 10 and Next's transitive plugins |
| Prisma format, generate and migrate diff from empty | Passed. Initial migration includes SQL checks |
| npm run lint, npm run typecheck, npm run build | All passed. 19 generated pages including framework routes |
| npm run dev -- --test --postgres | **3 groups passed, 0 failed, 0 skipped**. Same test launcher as npm run test:database. Fresh isolated database, migrate deploy, seed, production HTTP server and headless Chrome |
| npm run dev -- --postgres | Separate persistent cluster initialized and seeded, server ready on 3100 |

1. Signed-out requests redirected to login. API returned 401 and missing page returned 404.
2. Real HTTP and PostgreSQL checks verified seeded admin and employee totals, disabled and expired sessions, report grants, last-admin self-removal denial, one-time invitation acceptance and retry denial, owner restrictions, cross-agency reads, mutations and linked IDs, empty aggregates, cursor paging, lost reasons, concurrent conversion with one client and one conversion audit, notes, contacts, archive restrictions, task reopening, meeting conflicts and midnight rescheduling.
3. Chrome checked invalid and valid login, drawer and dialog Escape, focus restoration, all seven primary views and examples at 1440, 1024 and 390px with reduced motion and document width assertions. Created, qualified, proposed and converted a lead on mobile, reloaded the client, created and reopened a task, created and cancelled a meeting, located it through global search, changed employee report access, signed out and verified employee denial on settings. No uncaught page errors in the final run.

Screenshots are generated in the ignored test-results directory. See [desktop dashboard](../test-results/dashboard-1440.png), [laptop leads](../test-results/leads-1024.png), [phone dashboard](../test-results/dashboard-390.png) and [phone conversion](../test-results/converted-390.png). They show fictional test data after API mutations. Desktop shots capture the viewport, so scroll for additional rows in the live app.

## Issues addressed

| Severity | Reproduction and expected behavior | Resolution |
| --- | --- | --- |
| High | Direct shell HTTP calls were blocked and the baseline lacked a database. QA needed a real server and fresh database. | Launch temporary PostgreSQL and the application together using scripts/dev.mjs. API and browser tests passed. |
| Medium | Browser reported a server/client text mismatch during the workspace tour. Expected consistent settings options. | Generate time zone and currency options once on the server. Repeated Chrome runs had no hydration errors. |
| Medium | Searching for a future meeting opened the current week. Expected the matching meeting. | Pass startsAt from shell and agenda, open the matching week in schedule.tsx and check it in tests/ui.test.mjs. |
| Test harness | The example skeleton is intentionally visible. Auth also rate-limited a burst of test logins. | Exempt the sample skeleton from loading checks and respect the login window. Production limits unchanged. |

QA edits include the settings page and src/features/settings.tsx, shell, overview and schedule, tests/routes.test.mjs, tests/ui.test.mjs, README and this report. See the other three handoffs for feature ownership.

## Local walkthrough

1. For first-time installation follow README. For an existing build run npm run dev -- --postgres. Visit http://127.0.0.1:3100. Use admin@studio.test with DEMO_PASSWORD from the local .env.demo file. Do not share the environment file. The second agency uses admin@orbit.test. All accounts are fictional.
2. Review live dashboard counts and month selection. Create a lead, choose Qualify, Send to proposal and Convert to client, confirming each. Reload the linked client. Add a note and contact.
3. Create a calendar meeting linked to that client in an available slot, reschedule and cancel. Create a task with a due time this month, complete and reopen. Check reports.
4. Open Team & access, manage employee@studio.test and review grants. Switch through Profile → Sign out and sign in as that employee. Check owned records and denial at /settings. Invitation links are manual and private. Never send test links.
5. Stop with Ctrl-C in the launching terminal. Keep .clientos/db and .env.demo together for subsequent runs. Rebuild before starting after source changes.

## Remaining boundaries

Only local Chrome was tested. No other browsers, physical devices, assistive technology audit, prolonged concurrency/load testing, forced network outages or deployment checks. The embedded PostgreSQL npm wrapper is a beta development dependency. Run a managed database with dedicated credentials, provision real users separately, review dependencies and auth configuration, and verify backups and production origins before deployment. No automated mail, external calendar sync or billing. The manual link must be delivered to the intended recipient through a trusted channel. Scheduling rejects ambiguous local times. No destructive database reset is required.
