# قرار بازی

[Page guide](README.md) · /tables/:id · Public for public tables

**Goal** — Decide whether to join from a card or a shared link.

**Phase 3 implemented** — Public details read from the database, including a separate organizer/venue fee breakdown, capacity, confirmed-player counts, experience and optional group/age preferences, reservation state, share link, and full/cancelled/unavailable states. The seat diagram is limited to this page and represents anonymous occupied or empty seats. Joining and host actions remain for authenticated participation phases. Membership rules displayed in seed data are illustrative and do not resolve the pilot's open policy decision.

## Behavior

- Show plan status, game and teaching, date, place, capacity, open seats, preferences, joining rule, cost conditions and host-reported reservation. Separate organizer fees, hourly charges and mandatory orders when known.
- Guests can read before signing in. پایه‌ام opens [joining](join.md). Accepted players see [updates](updates.md) and withdrawal. Hosts see [management](manage.md). Keep prospective participants from browsing the roster.
- Show undecided details clearly. Full or cancelled plans offer similar tables. Unavailable links return to Explore without leaking restricted details.

## Acceptance check

A player can tell whether a seat is available, whether the café is booked and what they may owe independently.
