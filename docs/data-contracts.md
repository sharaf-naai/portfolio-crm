# Agent 04 · Data handoff

This handoff describes the optional database mode. See [sample mode](sample-mode.md) for the current default.

## Setup and files

Added prisma.config.ts, prisma/schema.prisma, prisma/migrations, src/server, src/app/api, src/contracts, scripts/{seed,dev}.mjs and tests/routes.test.mjs. Updated package manifests, .env.example and ignore rules. Use Node 26, npm ci, npm run generate, npm run build and npm run dev -- --postgres. This starts a persistent local PostgreSQL 17.12 cluster in .clientos/db, deploys migrations with Prisma 7.10.1 and seeds two fictional agencies only on an empty database. Open http://127.0.0.1:3100 with admin@studio.test or employee@studio.test and DEMO_PASSWORD in the generated, ignored .env.demo. Keep that file with the database. Never deploy it.

For an existing PostgreSQL server copy .env.example to .env, set CLIENTOS_MODE=database, DATABASE_URL, a random BETTER_AUTH_SECRET (openssl rand -hex 32), BETTER_AUTH_URL exactly matching the origin without trailing slash and a strong DEMO_PASSWORD only for demo use. Run npm run migrate, optionally npm run seed (database must be named clientos_demo or clientos_test), then npm run dev. No outbound email. Use npm run test:database after build for a fresh temporary cluster on 55439 and HTTP server on 3157. Test users use @studio.test and @orbit.test.

## Interface

Use the route matrix and request fields in architecture.md. The actual DTOs are in src/contracts/{access,crm}.ts. Use JSON and send same-origin cookies. All paths below start at /api. Responses wrap data, lists return data.items and data.nextCursor. Cache by viewer.id, resource and normalized query. Refetch on mutation, discard private state on logout or workspace change. Error codes and HTTP statuses follow architecture.md. Server validates permissions even when buttons are absent.

- POST auth/sign-in/email with email and password, POST auth/sign-out with {} use Better Auth 1.6.35 native responses. GET workspace returns active choices, POST workspace with membershipId binds the session. GET me returns ViewerDTO.
- GET memberships returns MembershipDTO[] directly in data. POST memberships/invite accepts email and optional role and grants and returns {id,url}. Deliver the one-time link privately to the intended address. The link serves as proof of mailbox control for new accounts. POST invitations/accept takes token from fragment, email, name and password (12–128 characters) for new accounts. Existing verified users must sign in and match the email. PATCH memberships/{id} accepts role, grants and/or status. PATCH settings takes timeZone and currency. Admin only except acceptance.
- GET leads, clients, contacts, tasks, appointments with optional q, sort, direction, limit, cursor, from and to plus matching scalar filters per architecture. GET by UUID, POST create, PATCH partial, DELETE archive. GET assignees?module=tasks for assigners. Use uppercase enum strings. POST leads example {"company":"Example Studio","service":"Design","source":"Referral","valueMinor":250000}. POST leads/{id}/stage with {"stage":"QUALIFIED"}, repeat for PROPOSAL then POST leads/{id}/convert with {}. LOST requires lostReason. Activities GET by clientId or leadId, POST same plus text. Use allowedActions for each record and grants for creation. Appointment times require offsets, reports accept YYYY-MM-DD workspace boundaries, end exclusive.
- GET dashboard and reports use current month unless from and to supplied. Counts and money derive from scoped queries. Disabled modules omitted. Agency row locks serialize writes including conversion, meeting conflicts and membership edits. Throughput is limited to one writer per agency at a time.

## Evidence and next work

Prisma format, generate, migration, seed, lint, typecheck, build and both live Node test groups passed locally. Tests include unauthenticated denial, employee restrictions, cross-tenant reads and writes, conversion retries in parallel, linked records, meeting overlap, tasks and deactivation. No Git metadata. npm reports ESLint plugin peer warnings. No deployment or production mail delivery verified. Agent 03 can now replace signed-out route boundaries with authenticated CRM views. Agent 05 should rerun tests and check role and browser flows.
