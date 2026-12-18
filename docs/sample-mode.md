# Database-free preview

The default app now opens /dashboard with fictional Folio Studio records. Run npm run dev on port 3000. Login and join redirect to the dashboard. The profile identifies the sample workspace, and invitations, account switching and workspace preferences are unavailable. CRM edits and sample team changes are stored only under clientos.sample.v1 in localStorage. Different browsers, ports and hostnames have separate copies. Use fictional information only. Browser storage can be cleared and offers no access control, backup or durable audit history.

## Integration

The mode switch in src/server/mode.ts, session.ts, app layouts, core.ts and auth route bypasses sign-in and rejects backend requests unless CLIENTOS_MODE=database. src/contracts/access.ts supplies the fictional viewer. src/features/shared.tsx selects sample.ts in the preview, while shell.tsx and settings.tsx hide unsupported account actions. scripts/dev.mjs and package.json keep database-backed launch and testing behind explicit options. README, .env.example and stage handoffs describe the two setups. Existing PostgreSQL data remains on disk.

## Verification

Lint, TypeScript and the Next.js production build passed. The Chrome test in tests/preview.mjs passed against the running local dev server via npm run dev -- --test. It checks entry, login and join redirects, all seven workspace pages, conversion and task persistence after reload, meeting creation and cancellation, dashboard refresh, zero UI API requests, no uncaught browser errors and a disabled /api/me. The original database suite was intentionally left off. Before returning to the optional backend, follow README and rerun npm run test:database. No Git metadata was available for a tracked diff.

## Dashboard case study

The sample dashboard links to [Sharaf Naai’s ClientOS case study](https://www.sharafnaai.dev/projects/clientos). The link in `src/features/overview.tsx` uses the preview flag and excludes reports. It sends no workspace data. The production build, lint and local Chrome link checks at 360, 768 and 1440 pixels passed. Database mode was not exercised. Check the preview condition when changing workspace navigation.
