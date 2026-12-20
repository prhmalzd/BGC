# مدیریت قرار

[Page guide](README.md) · Table controls · Host only

**Goal** — Keep the plan and occupancy accurate.

**Phase 5 implemented locally** — host-only edits, approval and decline, capacity recheck, reservation changes, cancellation and structured update history. Confirmed players keep their seats when the host edits a plan, with change history visible. Reconfirmation and proactive notifications remain open.

## Behavior

- Reuse the [creation fields](create.md) for editing. Manage pending requests if approval applies, occupied seats and reservation status separately.
- Recheck capacity on acceptance. Notify affected participants of changes. Confirm cancellation, close joining and retain the notice.
- Prevent reducing capacity below confirmed occupancy. Handle the last seat being taken during review.

## Acceptance check

Confirming the venue does not accept applicants. A non-host cannot edit by following a link.

**Open — reconfirmation rules after changes and post-acceptance profile visibility.**
