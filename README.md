# ClientOS

## Start with sample data

Run `npm ci` once on a new checkout, then `npm run dev`. Open [ClientOS](http://127.0.0.1:3000) to go directly to the dashboard. No database, credentials or environment file is required. Use fictional data only. Edits stay in localStorage for this browser and origin under `clientos.sample.v1`. Clearing that key removes local edits.

With the server running on port 3000, `npm test` runs the sample workspace check in a fresh browser context. Testing uses macOS Chrome or Playwright Chromium (`npx playwright install chromium`).

## Optional PostgreSQL mode

Use Node 26 and npm 11. From the project root run

```sh
npm ci
npm run generate
npm run build
npm run dev -- --postgres
```

Open [ClientOS](http://127.0.0.1:3100). Use `admin@studio.test` or `employee@studio.test` and the generated `DEMO_PASSWORD` in `.env.demo`. This local demo uses a persistent PostgreSQL database in `.clientos/db` and seeds fictional records on first launch. Keep the private environment file with the database. Do not use demo accounts or data in production.

For a separate database and hot reload, see [setup and API contracts](docs/data-contracts.md). Run `npm run test:database` after a build for an isolated database and browser checks. Tests use installed macOS Chrome or Playwright Chromium (`npx playwright install chromium`). See the [QA handoff](docs/release-checklist.md) for scope and remaining limitations.

## Original starter kit

ClientOS is a multi-tenant CRM for creative and digital marketing agencies. It is an agency-facing SaaS product, not a public agency portfolio site. An agency uses it to manage lead conversion, customer relationships, appointments, tasks and operations. Agency admins manage access; employees operate within their authorized workspace.

## Quick start in VS Code with Codex

1. Extract this directory into your project root (merge with existing files carefully; do not overwrite an existing AGENTS.md without reviewing it).
2. Open that project in VS Code. Open `clientos-ui-preview.html` in a browser to see the visual direction. This is a standalone UI prototype with fictional data and local browser state; it is not the production app.
3. Start a Codex session in the project. Paste the following prompt, substituting each stage filename in order from the table below:

> Read AGENTS.md and agents/01_ARCHITECT.md fully. Act as the assigned agent. Implement only the scope specified in that file, inspect the repository first, run relevant checks, and write the required handoff. Do not begin another agent's scope. Report any blockers rather than silently replacing architectural decisions.

4. Do not run later stages until their predecessors' acceptance checks and handoffs are complete. Use separate Codex sessions for distinct roles if desired; no automatic agents or API keys are installed by this kit.

| Order | Agent | Instruction file | Handoff |
|---|---|---|---|
| 1 | Product architect | agents/01_ARCHITECT.md | docs/architecture.md |
| 2 | UI/UX designer | agents/02_DESIGN_SYSTEM.md | docs/design-system.md |
| 3 | Backend/data & business logic | agents/04_DATA_AND_LOGIC.md | docs/data-contracts.md |
| 4 | Frontend / CRM | agents/03_CRM_FEATURES.md | docs/frontend-handoff.md |
| 5 | QA & integration | agents/05_QA_INTEGRATION.md | docs/release-checklist.md |

Stages 2 and 3 may work in distinct branches after architecture is locked; e.g. UI foundations vs database/API. Merge and verify their contracts before stage 4. Do not let multiple agents modify shared files simultaneously. Stage 5 does not approve a release until end-to-end flows and permissions actually pass.

## Suggested MVP
- Login and agency membership, Admin/Employee roles.
- Dashboard based on real workspace data.
- Leads with board/table views, filters, ownership, stage changes and conversion.
- Clients/contacts and activity history.
- Appointments/meetings with list and calendar, reminders inside the app.
- Tasks with priorities, due dates and statuses.
- Basic aggregate reports and admin user/permission management.

## Design direction

Warm white canvas, deep graphite navigation, acid lime actions, soft lavender and apricot emphasis. An editorial composition with bold but readable typography, generous rounded surfaces, status chips and clear data hierarchy. Use the supplied prototype as a visual north star, not a requirement to copy its demo content or implement everything in a single HTML file.

The production implementation should have actual persistent storage, server-enforced authorization, tested business rules, and usable loading/empty/error states. Any integration such as email delivery, calendar sync, real-time collaboration, or external billing is optional unless specifically scoped; no mock integration should be reported as live.
