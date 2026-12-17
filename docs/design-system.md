# ClientOS design foundation · Agent 02

## Implementation

The shell and components live in `src/components/ui.tsx`. The root layout in `src/app/layout.tsx` loads `src/styles/system.css`. The interactive route `/examples` in `src/app/examples/page.tsx` uses explicitly fictional content, local controls and label-length data. It has no connection to CRM data. These files and this handoff constitute the design stage changes. No added dependency.

## Visual vocabulary

- Canvas #F6F5F0, white #FFFFFF, ink #191B18, muted #62665E, line #E5E7DF. Input outline #858A7E. Focus #4E31AA, 3px with white offset.
- Lime #DFFF67 with ink or olive #35520E. Lavender #D9C9FA, apricot #FFD6B8, mint #D9F1E5. Reserve #A02824 on #FFEBE8 for errors and destructive intent. Pair color with explicit text.
- Inter, Helvetica Neue, Arial and system sans fallback. Body 15px, labels 14px, eyebrow 12px, section titles 22px, page titles 30–46px, numbers 30–48px. Headings have tight tracking, numeric columns use tabular figures.
- Cards use 24px radius and 16–24px padding. Controls use 12px radius and 44px minimum height. Buttons are 42px capsules. Only overlays have substantial elevation (0 12px 45px #191B1824).
- At 1440px the shell uses a 16vw navigation rail, 24px gutters and a fluid workspace. At 1024px the rail floors at 204px. Below 1024px switch to a left drawer. Below 641px use 14px gutters, 12px gaps and 20px cards. At 390px the content area is 362px. Tables have local keyboard-scroll regions.
- Use `.stack` for a 16px vertical grid, `.grid` for automatic 240px minimum tracks, `.row` for wrapping actions and `.page-head` for split headings. Use `.eyebrow` and `.muted` sparingly. Honor reduced motion.

## Public component contract

All named exports come from `@/components/ui`. Interactive callbacks require client components.

| Name | Props and use |
| --- | --- |
| WorkspaceShell | agency, name and role strings, navigation array of {href,label}, children, optional search, notifications and userMenu nodes. Pass only authorized links. Includes main landmark, skip link, active path, drawer and sidebar. |
| Wordmark, Icon | Wordmark takes no props. Icon takes name matching a top-level section or menu. Icons are decorative. |
| Button | Native button props, default type button. variant primary, secondary, dark, danger or ghost. Explicit type submit for forms. |
| Input, Select, Search | Native props plus visible label string. Provide option children to Select. |
| Card, DataRow, ActivityList | Native section props for Card. DataRow wraps child nodes. ActivityList takes li children. |
| Badge, StageBadge, Avatar | Badge children and optional tone neutral, lime, lav, peach, mint or danger. StageBadge takes stage string. Avatar takes name and needs adjacent readable text. |
| Dialog, Drawer | open boolean, title, onClose and children. Native modal handles focus, Tab containment and return. Escape calls onClose. Mount the component consistently and change open. |
| Tabs | label, options string array, value and onChange(value). Segmented pressed buttons for switching views. Tab between choices and use Space or Enter. |
| Table, Chart | Table takes label plus thead and tbody children. Chart takes title and children with textual values or an equivalent summary. |
| MetricCard | label string, value node, optional tone and children. |
| Skeleton, EmptyState | Skeleton has no props. EmptyState takes title and optional explanation or action children. |
| InlineAlert, Toast | Alert children for errors. Toast takes message and onClose. Keep mounted with empty message between notifications. Clears after six seconds or dismissal. |

```tsx
import { Card, Button, StageBadge } from "@/components/ui";

<Card className="stack">
  <div className="page-head"><h2>{lead.company}</h2><StageBadge stage={lead.stage} /></div>
  {canEdit && <Button variant="secondary" onClick={edit}>Edit lead</Button>}
</Card>
```

## Screen recipes and integration

- Dashboard pairs a wide lime `.feature` agenda with white metric cards. Follow with a pipeline Chart and dated DataRows, then the recent-lead Table. Stack the sections on narrow screens.
- Lead controls pair Search and Tabs above Table or stage columns with StageBadge. Provide button-based moves. Client details use a contact Card and chronological ActivityList.
- Calendar uses `.event` buttons with text and local times. Keep the upcoming list available. Tasks pair DataRow with priority, due date and an explicit completion action.
- Reports pair a period control with Chart and readable values. Team settings use a labeled roster Table, permission fields and explicit confirmation Dialog for deactivation.
- Agent 03 mounts the shell, connects allowed actions and supplies live measurements from Agent 04. Omit unavailable actions or show a persistent reason next to disabled controls. Retain server denial handling, focus return, retry and empty states.

## Checks and remaining work

Scoped ESLint and isolated strict TypeScript checks for the component and layout passed. The full project TypeScript check during parallel development reported server errors while Prisma and Temporal dependencies were being prepared. No UI diagnostics. Git history unavailable. No-index checks emitted no whitespace diagnostics. Eight computed text contrast checks passed 4.5:1, including muted on canvas (5.37), ink on lime (15.39), ink on lavender (11.30), and danger on its background (6.48).

Reviewed native dialog, skip link, keyboard controls, labels, focus CSS and reduced-motion rules in source. No interactive browser size verified independently by Agent 02. Integration QA should exercise /examples at 1440, 1024 and 390 pixels, keyboard traversal and Escape, horizontal table scrolling, filter clearing and notification dismissal. Shared build and browser results belong in the release checklist.

## Integrated QA

Subsequent Chrome checks passed on the example route and seven workspace views at 1440, 1024 and 390px. The automated checks covered document overflow, reduced-motion mode, modal dismissal and focus restoration. See [QA evidence](release-checklist.md) for screenshots and limitations.
