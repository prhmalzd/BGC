# پایه‌ام

[Page guide](README.md) · Table action · Sign-in required to submit

**Goal** — Request a seat without a written introduction.

**Phase 5 implemented locally** — interest for tentative plans or unknown capacity, pending approval or instant confirmation for scheduled plans with capacity, explicit joining after sign-in, and withdrawal. Server checks the current revision and locks the table row for allocation. Waitlists remain open.

## Behavior

- Return from [verification](signin.md) to the same table. Recheck seats, terms and changes. Require an explicit action to proceed.
- For tentative plans, propose علاقه دارم without holding a seat. For approval show درخواستت فرستاده شد. Only confirmed attendance gets جات سر میزه. Allow withdrawal from [My tables](my-tables.md).
- If full or cancelled, prevent submission. If offline or uncertain, refresh status before retrying. Declines stay private.

## Acceptance check

A repeated tap never creates two requests. A pending player cannot mistake a request for a seat.

**Open — instant joining versus approval and whether to offer a waitlist.**
