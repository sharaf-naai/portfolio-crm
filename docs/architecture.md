# ClientOS · Product architecture

## Decision and scope

The starter contains a standalone HTML preview and role briefs. Preserve the prototype separately. Build a single Next.js 16.5.1 App Router application with React 19.3.1, strict TypeScript 5.9.3, ESLint 10.17.0 and npm 11.21.3 on Node 26.15.0. One deployment keeps the server access layer close to the routes. Use component CSS and system fonts initially.

Agent 04 targets PostgreSQL 17, Prisma ORM 7 with matching PostgreSQL adapter and Prisma Migrate, Better Auth 1.6 with database sessions and Prisma adapter, and Zod 4 for server schemas. These are planned version lines. Resolve supported patched releases and lock compatible versions together before implementing authentication. See [Next authorization guidance](https://nextjs.org/docs/app/guides/authentication), [Prisma support](https://www.prisma.io/docs/orm/reference/supported-databases) and [Better Auth adapter](https://www.better-auth.com/docs/adapters/prisma).

The MVP serves creative and marketing agencies. It covers sign-in, team access, a live dashboard, lead conversion, client relationships, an agenda with in-app reminders, tasks and basic reports. Exclude public portfolios, billing, outbound delivery, calendar sync, exports, real-time collaboration and generic project management. The preview's agenda, pipeline, recent leads and team focus inform composition only. Never import its local state or role switch.

## Routes and shell

Today the root and seven reserved workspace pages share a signed-out redirect. Login is an explicit availability notice. There is no identity, private content or working API yet. The following is the implementation contract.

| Path | Access and content |
| --- | --- |
| / and /login | Outside shell. Signed out goes to login. With an active membership go to dashboard. Offer workspace selection at login for multiple memberships. |
| /dashboard | Active member, scoped metrics, agenda, tasks and recent leads |
| /leads and /leads/[id] | Lead read, board/table and detail |
| /clients and /clients/[id] | Client read, directory and detail with contacts and timeline |
| /calendar | Appointment read, week/month and upcoming list |
| /tasks | Task read, mine/all within grant |
| /reports | Explicit reports grant, scoped aggregates |
| /settings | Admin only, team, rights, timezone and currency |

Agent 02 supplies WorkspaceShell under src/components with children, navigation, user menu, search and notification slots. Agent 03 mounts it in src/app/(workspace)/layout.tsx around authorized pages. Use one filtered navigation list with visible labels, active link and skip link. At 1024px and above use a compact sidebar, below use a menu button and keyboard drawer with Escape and focus return. At 390px keep actions reachable and scroll tables locally. Omit unsupported slots. Provide labeled controls, contrast, reduced motion, visible focus, pending, empty, retry and announced success/error states.

Expired or missing session redirects pages to /login and returns 401 for APIs. An authenticated user without active access sees an access-denied state with sign-out and workspace selection, never a redirect loop. Denied modules render a forbidden state without fetching records (API 403). Unknown routes and absent, archived, cross-agency or out-of-scope IDs yield the same generic 404. An in-scope record with insufficient write rights yields 403. No protected content in static output.

## Authority and enforcement

Better Auth owns identity and session cookies. Use HttpOnly, SameSite and production Secure cookies, trusted origins and CSRF checks for writes. Verify the session on the server. Bind selected membership to that session after checking userId and ACTIVE status. Resolve fresh membership, role, grants and agency on every request, including search, relations, totals and mutations. Never authorize from a supplied agency, role, cached shell or UUID. Recheck under transaction lock for writes. Switching workspace requires revalidation and clearing client state. Never share private responses across sessions.

Route handlers and Server Components call the same server-only services. Only the data layer accesses Prisma. Require a server-derived actor context, constrain queries by agencyId, deletion and scope in SQL, including updates and counts. Validate every linked ID in that context. Restrict nested projections independently and omit inaccessible IDs and labels. No unscoped lookup then client filtering. Deny unknown actions and missing grants.

| Resource | Active Admin | Active Employee default |
| --- | --- | --- |
| Agency | Read and update settings | Read display settings only |
| Identity and membership | Own session plus agency roster, invite, revoke, change role/rights, deactivate, reactivate | Own profile read, session/logout and own effective rights only |
| Leads | Read, create, edit, assign, transition, convert, archive | Read/edit owned, create self-owned, transition and convert owned |
| Clients | Read, create, edit, assign, archive | Read all, create self-owned, edit owned |
| Contacts | Read, create, edit, archive under client | Read with client, create/edit with client edit |
| Activities | Read and append notes on parent | Read with parent, append notes with parent edit |
| Appointments | Read, create, edit, reassign organizer, reschedule, cancel, archive | Read/edit/reschedule/cancel own, create as organizer |
| Tasks | Read, create, edit, assign, complete, reopen, archive | Read/edit/complete/reopen assigned, create for self |
| Dashboard and reports | All agency aggregates | Dashboard within read scope, reports off |
| Audit events | Read within agency | No access |

Admin can set per-employee read and edit scopes NONE, OWN or ALL independently for leads, clients, appointments and tasks. Edit cannot exceed read. Separate create, assign, archive flags per module and lead convert and reports flags follow the table. Unlisted flags default off. Create requires at least OWN edit. Assign requires ALL edit and permits reassignment to an active same-agency member with read access to that module. Only assigners see a minimal eligible member picker (id and display name). Others create for self and cannot change ownership. OWN compares membership to ownerId, organizerId or assigneeId respectively. Archive requires edit plus archive flag. Contacts inherit client scope and archive flag, with no separate assignment. Activities and audit events are immutable, system events are server-written only. Linked objects require parent read to link, and conversion also requires client create. No employee grant permits account, access or settings administration.

## Storage contract

All IDs are UUIDs. Mutable rows have createdAt and updatedAt. Append-only rows have createdAt only. Every agency-owned row has agencyId, unique (agencyId,id) and composite foreign keys to tenant parents and membership actors. Index foreign keys with agency first. User is global, and Agency is the tenant root. Fields below are required unless marked optional.

| Entity | Fields and relations | Additional keys within agency |
| --- | --- | --- |
| Agency | name, currency, timeZone, isDemo | Global primary key |
| User | normalized email, name, emailVerified, auth-managed credentials and sessions in separate tables | Globally unique email |
| Membership | role ADMIN or EMPLOYEE, status, grants, normalized email, userId optional until acceptance, optional invite digest and expiry | Unique email and unique linked user, index status/role and reverse user lookup |
| Lead | company, service, source, ownerId, stage, valueMinor, optional email, lostReason, wonAt and clientId | Unique non-null clientId, index owner/stage, createdAt and wonAt |
| Client | name, ownerId, optional service | Index name and owner, inverse original lead via Lead.clientId |
| Contact | clientId, name, email or phone required | Index client/name |
| Activity | exactly one leadId or clientId, actorId, kind, text | Parent and createdAt |
| Appointment | title, organizerId, startsAt, endsAt, status, optional leadId or clientId | Organizer/start and status/start |
| Task | title, assigneeId, status, priority, optional dueAt, completedAt and leadId or clientId | Assignee/status/dueAt |
| AuditEvent | actorId, action, targetType, targetId, requestId, sanitized change summary | Target type/id and createdAt |

Use deletedAt for CRM archives. Exclude archived rows from normal reads and metrics. Confirm destructive changes, authorize and audit in the same transaction. No hard delete or cascading loss. Block parent archive with live contacts, open tasks or scheduled appointments until resolved. Retain timelines and conversion links even when archived. Hide archived relations from public projections. Memberships deactivate, identities remain independent. Never store credentials, invite tokens or note bodies in audit summaries.

## State changes

- New → Qualified → Proposal → Won. Any open stage may instead go to Lost with a trimmed nonempty reason. Lost and Won are terminal. Reject skips, reopening, direct Won writes and changes to conversion keys. Allow notes and reassignment on closed records. Lead source survives conversion.
- Convert only after confirmation. In one transaction lock the scoped lead, recheck actor and rights, then check existing linkage before stage validation. For a retry return the same visible pair without writes. A hidden or archived client blocks the retry with generic conflict. Otherwise require Proposal, create an active client from company/service owned by the converter, link it on the lead, set Won and wonAt, append activity and audit, then commit together. Enforce Won iff clientId and wonAt are present, both null otherwise. A single clientId slot, unique tenant link and row lock serialize concurrent attempts. Rollback leaves no orphan. Manual clients have no originating lead. Never merge by name.
- Appointments and tasks may link to at most one lead or client. SCHEDULED meetings require a positive interval. Reschedule only while scheduled. Reject same-organizer scheduled overlaps with 409, including concurrent writes (serialize on organizer membership). Adjacent intervals are valid. Confirm cancellation to CANCELLED or mark COMPLETED after start. Both are terminal. Derive in-app reminders from scheduled starts in the next 15 minutes. No external attendees or delivery.
- Tasks start TODO, move between TODO and IN_PROGRESS, complete from either to DONE with server completedAt, reopen to TODO and clear completedAt. Priority LOW, MEDIUM (default), HIGH or URGENT. Overdue means unfinished and dueAt before now.
- Bootstrap the first admin through trusted provisioning. Admin invites a normalized email into INVITED with explicit role and grants (default Employee). Return one manual link once to the admin. Store only the token digest, expire after 48 hours and invalidate on reissue or revocation. Require a verified matching identity and consume once transactionally to become ACTIVE. Revocation moves to INACTIVE. Reinvite unlinked users, explicitly reactivate linked ones with reviewed rights. No public workspace enrollment. Deactivation invalidates agency access immediately including existing sessions. Keep existing assignments for admin reassignment. Serialize role and status changes on agency, forbid self-demotion/deactivation and removal of the last active admin. Confirm and audit access changes. Never send test invitations or email.

## Shared interface

Agent 04 defines branded UUID strings (LeadId, ClientId, MembershipId and equivalents) in src/contracts. Validate JSON, path, cursor and query on the server with strict schemas. Reject unknown fields, blank required text, invalid enums, malformed email, unsafe money and invalid timestamps. Use bounded text (names 160, notes 4000, search 100). Server assigns identity, agency, timestamps and audit data. Use plain text rendering.

- Route handlers under /api. Better Auth owns /api/auth/*. GET /api/me returns ViewerDTO with active membership, display settings and capabilities. POST /api/workspace selects a validated membership. Use plural /api/leads, /api/clients, /api/contacts, /api/appointments, /api/tasks with GET list, POST create, GET/PATCH/DELETE by /{id}. DELETE archives. PATCH uses ownerId, organizerId or assigneeId for assignment with separate checks.
- POST /api/leads/{id}/stage with stage and optional lostReason. POST /api/leads/{id}/convert returns {lead, client}. PATCH status on appointments/tasks follows the lifecycle above. GET/POST /api/activities accepts exactly one parent and POST adds note text. GET /api/dashboard and /api/reports use the metrics below.
- GET /api/memberships, POST /api/memberships/invite, PATCH /api/memberships/{id} for role, grants or status, POST /api/invitations/accept for verified token redemption, PATCH /api/settings. GET /api/assignees?module=tasks uses assignment permission. No global user directory.
- Public types LeadDTO, ClientDTO, ContactDTO, ActivityDTO, AppointmentDTO and TaskDTO expose the table's business fields with id, timestamps and allowedActions. Limit people to {id, displayName}. MembershipDTO adds email, role, status and grants for admins. No raw ORM objects, invite digests, session internals or hidden relations. DashboardDTO and ReportDTO share MetricsDTO. Dashboard adds agenda, recentLeads and dueTasks.
- Return {data} or {data: {items, nextCursor}}. Use 201 on creation, 200 on other successes including archive with {id}. Errors use {error: {code, message, fieldErrors?, requestId}}. Use 400 INVALID_INPUT, 401 UNAUTHENTICATED, 403 FORBIDDEN, 404 NOT_FOUND, 409 CONFLICT, 500 INTERNAL with safe copy. Never return stack traces.
- Lists use q, cursor, limit (25 default, 1–100), sort and direction (asc/desc). Default createdAt desc, calendar startsAt asc. Allow createdAt plus company/valueMinor for leads, name for clients, startsAt for meetings and dueAt for tasks. Place nulls last and use id as stable tie-breaker. Encode last sort value and id in opaque validated cursors. Reset on filter change. Filters include stage/ownerId, clientId, organizerId, assigneeId, priority, status and applicable from/to. Mine uses current membership. All remains scoped.
- Key client reads by membership, resource and normalized filters or id. After commit refresh affected lists, details, timelines, dashboard and reports. Clear caches on session or permission changes. Use private no-store responses.

## Time, money and metrics

Use UTC timestamptz and RFC 3339 instants with offset on input, Z on output. Interpret selected dates as local midnights in agency IANA timeZone, convert each boundary independently to UTC and use [from,to). Reject nonexistent local times and require explicit offset for ambiguous times. Calendar includes intervals overlapping the window. Store nonnegative integer minor units, validate safe integers including sums and format with Intl using agency ISO 4217 currency (demo USD). Reject currency changes once any monetary lead exists, including archived leads. No exchange rates.

Use one server asOf per response. Default reporting period is the current workspace calendar month. Exclude archived records, filter by read scope before aggregating and omit denied modules entirely. Show period and snapshot labels separately.

| MetricsDTO key | Definition |
| --- | --- |
| openLeads, pipeline | Current open count across New, Qualified and Proposal. Pipeline gives count and sum of valueMinor by current stage across all live leads. Open value sums open stages only. |
| wonLeads, wonValueMinor | Count and sum for wonAt in period. Won value measures deals, never collected revenue. |
| activeClients | Current non-archived client count |
| upcomingMeetings | Scheduled starts in period at or after asOf, agenda ordered earliest first |
| taskCompletion | DONE count / total for tasks due in period, excluding undated tasks. Return both counts and null ratio for zero denominator. |

Recent leads sort by createdAt descending. Due tasks are unfinished tasks due in period ordered earliest first. Empty counts are zero. Never fill charts with example points.

## Local setup and handoff

From the project root with the Node and npm versions above, run `npm ci`, then `npm run dev -- --hostname 127.0.0.1` and open http://127.0.0.1:3000. No environment values or database are needed for this baseline. Stop dev with Ctrl-C. Run `npm run lint && npm run typecheck && npm run build && npm test` in that order. Tests inspect the most recent production build. Use `npm start` after building to serve it.

For the data stage provision a dedicated local PostgreSQL database and separate test database. Copy .env.example to .env only if absent. Set DATABASE_URL to the local PostgreSQL connection string, generate BETTER_AUTH_SECRET locally with `openssl rand -base64 32` and match BETTER_AUTH_URL to the exact browser origin. Keep all values server-only. Migration, seed and sign-in commands await Agent 04.

1. **01 complete** — added docs/architecture.md, .env.example, .gitignore, package.json, package-lock.json, tsconfig.json, next.config.ts, eslint.config.mjs, src/app/{layout,page,not-found}.tsx, src/app/login/page.tsx, the seven src/app/(workspace) page.tsx entries above and tests/routes.test.mjs. Preserved starter files. Next configuration prevents automatic rewriting of AGENTS.md.
2. **02 next** — own src/components, src/styles and docs/design-system.md. Implement responsive shell and accessible primitives with typed slots. Verify at 1440, 1024 and 390px. Keep examples separate from live navigation.
3. **04 data** — own prisma, src/server, src/contracts, src/app/api and docs/data-contracts.md. Coordinate dependency and environment changes. Implement and test the contracts above, including two labeled fictional agencies, isolation, conversion races, last-admin races and metrics. Document exact setup, API schemas and test results. No outbound delivery. Can proceed independently of 02 on a separate branch.
4. **03 integration** — after both handoffs, own src/app pages/layouts and src/features. Replace signed-out re-exports with authorized views, wire login and session flows, and replace static checks with HTTP tests. Record docs/frontend-handoff.md.
5. **05 QA** — verify persistence, permissions, browser journeys, accessibility and clean setup. Document defects, evidence and demo runbook in docs/release-checklist.md before any readiness decision.

### Verification and open issues

- Clean offline npm ci passed using a writable copy of the local cache. Registry DNS failed. The lock selects cached ignore 7.0.17 within its allowed range. npm reported ESLint 10 peer warnings from transitive plugins. Recheck compatibility and package advisories with registry access.
- Lint, strict typecheck and production build passed. Two Node tests passed against generated metadata for login redirects and 404. Dev reported ready. Sandbox denied production listener and HTTP test connections (EPERM). The initial two HTTP checks could not run to assertion. No live browser, session or end-to-end verification.
- No Git repository here. git status and git diff --check unavailable. Reviewed new files with no-index checks. No psql or Docker on PATH. Database, authentication, navigation UI and CRM workflows remain unimplemented by design. This is an architecture baseline only.
