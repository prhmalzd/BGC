# اطلاعات کافه

[Page guide](README.md) · Map panel · Public

**Goal** — Check a venue before choosing or hosting a gathering.

**Phase 7 implementation** — Café cards are available from the map and the independent café list. They use database venue details and game associations. Unknown details are labeled, and the initial venue is fictional. Café-specific results use the venue ID. Creation prefills the venue and leaves its reservation status unknown.

## Behavior

- Show name, address, opening hours, contact, fees and available games where known. Mark unknown values explicitly.
- View tables here applies a venue filter. میز بچین starts a [draft](create.md) with this café selected. Back restores the map.
- Keep creation available when there are no tables. Venue opening hours do not establish table availability.

## Acceptance check

Choosing a café never marks the gathering as reserved.
