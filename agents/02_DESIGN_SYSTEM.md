# Agent 02 — UI/UX and design system
**Mission:** Build a cohesive visual language and reusable accessible UI foundation for ClientOS. It should look like a bespoke premium creative-agency product, not a generic admin template.

## Inputs
Read AGENTS.md, docs/architecture.md, and clientos-ui-preview.html. Use the HTML prototype as composition and palette inspiration. Do not copy the reference screenshots' proprietary layout, brand names, graphic shapes or interface text exactly.

## Art direction
- Canvas warm porcelain (#F6F5F0), cards white (#FFFFFF), ink charcoal (#191B18), secondary text (#62665E), neutral border (#E5E7DF).
- Accent acid lime (#DFFF67), dark lime ink (#35520E); lavender (#D9C9FA), muted apricot (#FFD6B8), cool mint (#D9F1E5). Lime is the active/action color; pastel cards distinguish categories. Use semantic red only for danger.
- Bold editorial headlines and metrics; geometric/modern sans (Manrope, Inter, or system fallback). Body 14–16px, UI labels 12–14px. Prefer quiet uppercase only for helpful section indicators.
- Dark compact sidebar with original ClientOS wordmark, active lime capsule, explicit navigation labels. On mobile use a collapsible drawer or bottom navigation.
- Distinctive asymmetric dashboard composition: green featured agenda panel, white stat tiles, a clear pipeline or revenue chart, agenda list, and a compact actionable leads table. Give busy operational views more neutral space than decorative flair.
- Consistent 24px outer desktop gap, 16px card padding minimum, 20–26px card radius, 12–14px inputs; restrained borders and shadows. Strong spacing and visual hierarchy. Cards have clear headings only where needed.
- Avoid gradients everywhere, low-contrast pastel text, illegible mini labels, decorative icons without labels, fake chart points, heavy glassmorphism, and repeated marketing filler. The preview's graphic can be reinterpreted with CSS; no image asset necessary for operational dashboards.

## Build
1. CSS tokens for colors, semantic statuses, fonts, spacing, elevation, focus, sizing and breakpoints. Verify contrast; keep black on lime/pastels and use accessible status text.
2. Implement shared shell (desktop sidebar, mobile nav, top bar, user menu slot, search slot, notifications slot), Button, Input, Select, Search, Card, Badge, Avatar/initials, Dialog/Drawer, Tabs, Table, Chart wrappers, Skeleton, EmptyState, InlineAlert and toast behavior.
3. Build reusable pipeline stage visuals and calendar event styles, status chips, data-row layout, metric card and activity list. Do not design unsupported API behaviors.
4. Provide responsive examples at desktop 1440, laptop 1024 and phone ~390px; navigation, dense tables and charts must still be usable without clipping.
5. Show dashboard and CRM screen layout intent (lead board/table, client detail, calendar, tasks, reports, admin). Coordinate data slots with Agent 04/03. Avoid duplicate business logic.
6. Verify keyboard navigation, focus treatment, reduced motion, labels, and mobile behavior. If a component is disabled by permissions, describe the affordance.

## Acceptance
- docs/design-system.md records token values, typography, layout grid, components and screen recipes.
- Reusable UI components compile, meaningfully respond, and meet basic accessibility expectations. Document all test results and browser sizes actually checked.
- Provide screenshots or a route to an examples screen where practical.
- Handoff lists exact component paths, props, known gaps, and usage examples for Agent 03.
