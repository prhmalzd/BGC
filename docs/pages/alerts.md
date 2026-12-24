# اعلان‌ها

[Page guide](README.md) · /me/alerts · Signed in

**Goal** — Find updates that need attention.

**Phase 8 implementation** — The signed-in inbox lists the latest 50 alerts and the bell shows the unread count. Open an alert or mark all as read. The server records join requests, host decisions, plan changes, cancellations and public tables for subscribed games. Links open the current public table and never grant participation access. Push and SMS delivery are outside this phase.

## Behavior

- Open from header bell. Distinguish requests, decisions, changed plans, cancellations and opted-in game matches.
- Open the current [table](table.md) or [game](game.md). Explain expired links without exposing private data. Empty state links to Explore.

## Acceptance check

A pending notice never implies confirmation. A stale alert cannot restore withdrawn access.
