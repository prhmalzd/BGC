# شروع کنیم

[Page guide](README.md) · First sign-in · Verified player

**Goal** — Create a minimal profile and get a useful next action.

**Phase 4 implemented** — Nickname and Tehran, optional three-game selection with independent relationship flags, server-backed catalog search, matched tables and a prefilled creation link if no tables match. Shared-table signup returns after essentials. Avatar upload, editable shelf and game alerts follow in later phases.

## Behavior

- Collect nickname and city. Avatar is optional. For an interrupted join or publish return immediately after essentials.
- Otherwise offer zero to three games using [search](games.md) and the [picker](relationships.md). Show progress, skip and reassurance that more can be added later.
- Show matching tables or offer a prefilled draft and optional alerts. With no choices open Explore.

## Acceptance check

Skipping optional games never prevents access. The fourth game can be added later from the shelf.
