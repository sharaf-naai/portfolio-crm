# Agent 04 — Data, backend & business logic
**Mission:** Implement the persistent data model, authentication/authorization and validated business operations. A dashboard cannot be called fully functional without this layer.

## Inputs
Read AGENTS.md and docs/architecture.md; coordinate DTO names with Agent 03. Inspect current dependencies and preserve agreed stack.

## Build
- Migration-backed schema with tenant IDs, constraints, relations, timestamps, meaningful indexes and audit records. Seed fictional records for at least two separate agencies plus admin and employee memberships for isolation tests; never include real credentials or secrets.
- Real sign-in/session handling using the chosen established authentication solution. Enforce active membership, role and scope server-side in every query and mutation. Provide permission helpers and unit tests. Admin account management must validate invitation, role change, deactivation and protect against accidental last-active-admin removal. External invitation email is optional; document actual mechanism.
- Implement typed service layer and route/action interfaces for Leads (CRUD, stage, owner, notes, conversion, filters), Clients and Contacts (CRUD, activity), Appointments (CRUD, time range, linked client, status), Tasks (CRUD, assignee, priority, due dates, status), and administrative membership.
- Atomic idempotent conversion: when marking Won, ensure client linkage and lead source preserved; transaction plus uniqueness constraint protects retries; audit the event. Lost requires a clear state/reason policy. Reject malformed transitions/invalid relationships across tenants.
- Implement aggregate dashboard and reports from authorized records only: open leads, won leads, active clients, upcoming meetings, task completion, pipeline counts/values, date filters. Define date window boundaries and currency treatment; never fabricate totals.
- Validate input and return consistent typed response/errors (401/403/not-found as appropriate); use pagination and filters where relevant. Return sanitized DTOs rather than entire user rows/password hashes.
- Include environment example, migration/seed command instructions, and automated tests for CRUD, permission checks, cross-tenant ID manipulation, conversion concurrency/retries, and metrics.

## Acceptance
- Database migrations and seed run successfully in the available environment, or a precise blocker is documented.
- Tests show admin-only mutations are blocked for employees, unauthorized tenant objects are inaccessible, and disabled users cannot use workspace actions.
- docs/data-contracts.md lists endpoints/actions and parameter schemas, response DTOs, example safe requests, error outcomes, permissions, query keys, and frontend usage.
- Document changed files, checks run and expected environment variables. Agent 03 receives stable contracts, not dummy endpoints.
