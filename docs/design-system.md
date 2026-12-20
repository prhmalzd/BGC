# Bechinim design system · Phase 1

The approved discovery layout is [option 2](wireframes/discovery-2.png). The shared interface uses the standalone B logo, locally bundled Vazirmatn Variable and Lucide outline icons. The mobile bar reads right to left. At 760 px the same links become a right-side navigation column.

## Tokens

| Purpose | Value |
| --- | --- |
| Brand | #245747 |
| Brand dark | #193E33 |
| Canvas | #FAF6ED |
| Surface | #FFFEFA |
| Text | #292822 |
| Secondary text | #6A6B63 |
| Border | #DEDDD4 |
| Accent | #E77C42 |
| Success background | #E4EEE3 |
| Warning text / background | #984215 / #FCE8D9 |
| Danger text / background | #A32D2D / #FBE4E4 |
| Card / control corner | 16 / 12 px |

Use the accent for highlights. Use the darker semantic colors for status text. Page headings scale from 23 to 30 px, section headings use 18 px and body defaults to 16 px. Interactive buttons have at least 44 px height, visible focus and a disabled state. Space mobile content above the fixed navigation, including the safe-area inset.

## Implementation

- `apps/web/src/style.css` defines Tailwind theme tokens and shared layout styles.
- `apps/web/src/ui/primitives.tsx` contains Button, Surface and Badge.
- `apps/web/src/ui/format.ts` formats Persian numbers and toman amounts. Isolate English names with bdi and explicit direction when introducing mixed-language content.
- `apps/web/src/app/App.tsx` contains the responsive shell and initial routes. All new destination screens are placeholders while feature implementation proceeds.

The home route now displays the discovery list. The local health check is at /dev-status.
