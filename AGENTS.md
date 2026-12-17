# ClientOS — shared project instructions

## Product
ClientOS is a CRM operating workspace for creative and marketing agencies. Users are agency admins and employees, not a generic project-management audience. Fictional seed data may represent a creative studio. Build an original interface inspired by a modern bento dashboard, not a replica of reference products.

## Scope and ownership
Before editing inspect the repository, existing instructions, package manager, architecture, and git state. Preserve existing compatible decisions. Never reset, discard, or overwrite user work. Follow the assigned role instruction file. Keep edits scoped, and coordinate interfaces through the documented handoffs. Do not invent successful tests or completed integrations.

In a greenfield repository, default to a typed web application (Next.js + TypeScript is the suggested baseline), a PostgreSQL-backed persistence layer with a migration-capable ORM, an established authentication solution, and a componentized design system. Prefer existing project conventions over introducing a new framework. Document concrete stack versions in the architecture handoff, check official documentation where necessary, and keep dependencies minimal.

## Non-negotiable product rules
- Agency/workspace isolation applies to every read and mutation; server obtains the authorized workspace from the session and membership, never from an untrusted client parameter alone.
- Administrator can manage account memberships, employee rights and all workspace CRM records. Employee can manage permitted records within workspace, not permissions or accounts. Fine-grained permissions and ownership behavior must be explicit in a role matrix.
- Never expose private data to other tenants or rely solely on hidden buttons for security. Validate user input on server. Store secrets only in environment variables; provide an example without secrets.
- All core actions persist in the database. Demo fixtures must be identified and must not masquerade as live records.
- Use accessible components: keyboard support, focus, visible labels, meaningful status text, responsive layouts, sufficient contrast and reduced-motion support.
- No fake stats, dummy navigation, dead CTA, mock auth, or invented working API. Show clear empty, error, pending, and success states. If unfinished, say so explicitly.
- Currency is workspace-configurable; demo uses USD. Store money in integer minor units; dates/times in UTC with display converted to workspace timezone.
- Use meaningful original sample data only; avoid real personal information.
- Never send actual messages, emails, or invitations as part of seed/test runs.
- For destructive actions, use confirmations and permission checks, retaining an audit event.

## Shared handoff
Every stage writes its required markdown document under docs/ with decisions, changed files, tests run/results, known limitations, next agent tasks, and unresolved issues. Check git diff and lint/typecheck/tests relevant to the work before handing off. Do not mark release-ready without actual evidence.
