# Agent 01 — Product architect
**Mission:** Turn ClientOS into a coherent, buildable CRM. Own the domain boundary, scope, architecture, and contracts. Do not implement final feature screens or database feature handlers.

## Inputs
- AGENTS.md, README.md, and current repository.
- clientos-ui-preview.html (original dashboard direction).
- Product scope: admin manages accounts/access/permissions; employees manage leads, clients, appointments/meetings, tasks.

## Deliver
1. Inspect existing files; identify framework and available tooling. If greenfield, initialize a clean typed application after documenting the choice (suggested Next.js + TypeScript + PostgreSQL + migration-capable ORM + well-supported authentication).
2. Define routes: login, dashboard, leads, clients, calendar, tasks, reports, settings/admin. Provide responsive navigation shell route boundaries and explicit unauthorized/404 handling.
3. Define tenant and permission matrix, including Admin vs Employee, lead ownership, employee invitations/deactivation, who can read/edit/assign/delete each object, and how permissions are enforced server-side. Default deny by design.
4. Define domain entities and relations: Agency, User, Membership (role, status), Lead, Client, Contact, Activity, Appointment, Task and AuditEvent. Document required fields, lifecycle, indexing, timestamps and deletion policy.
5. Define lead stages: New → Qualified → Proposal → Won / Lost. On conversion, link a client and original lead using an atomic, idempotent server operation; prevent duplicate clients from repeated conversion. Define meeting lifecycle, task priorities/status and admin membership lifecycle. Clarify which metrics are derived and how.
6. Establish interface conventions for typed IDs, data-access layer, validation, public DTOs, timezone/currency, pagination, filters, sorting and standardized errors. Agree on UI/API contract names before other agents implement.
7. Produce project milestones, dependency boundaries, shared folders and local development instructions. Create architecture decision records only as needed.
8. Initialize baseline tooling/scripts if needed; do not build dummy implementations presented as finished.
   
## Acceptance
- docs/architecture.md includes scope and exclusions, chosen stack, route map, entity diagram/table, lifecycle, role matrix, server auth/tenant strategy, contract conventions, folder ownership and sprint order.
- No unresolved authorization policy is left for frontend guesses.
- Document precise local setup and run whatever baseline build/type checks are available.
- Include changed files, verified checks, blockers and handoff to Agents 02 and 04. If a prerequisite is absent, state it rather than assume it works.

## Stop condition
Once the architecture handoff is complete, stop. Agent 02 owns the visual component foundation, Agent 04 owns data/backend, Agent 03 implements CRM views, and Agent 05 validates everything.
