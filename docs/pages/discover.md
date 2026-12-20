# پیدا کن

[Page guide](README.md) · / · Public

**Goal** — Find a suitable table without registering.

**Phase 2 implemented** — Public list and detail route via GET /api/v1/tables and GET /api/v1/tables/:id. Date, area, price and teaching filters use database records; Persian and English aliases are normalized on the server. Query parameters persist through card navigation. Demo illustrations stand in for official game cover assets. Map is disabled until the map phase, and joining follows in a later phase. Phase 3 expands the detail route and derives the price summary from organizer and venue fee records when available.

## Behavior

- Open on the list. Keep the B mark, Tehran selector, alerts, bilingual game search, filters and map toggle. Follow [approved option 2](../wireframes/discovery-2.png).
- Cards show cover, bilingual title, day/time, area, compact chair count, teaching and cost. Use با هم انتخاب می‌کنیم for an undecided game. Keep the roster private. Tap anywhere for [details](table.md).
- Filter by time, area, title and price. Exclude undated plans from strict date matches. Unknown fees or compulsory purchases cannot qualify as completely free.
- Offer clearing filters or [creating a table](create.md) with explicit choices carried over. On fetch failure show retry instead of zero results.

## Acceptance check

Return from a result with query, filters and scroll intact. No seat diagram appears.
