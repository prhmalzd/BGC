# Bechinim information architecture · v0.2

**Confirmed** — mobile-first PWA, Persian RTL, Tehran pilot, table-first discovery, public browsing and optional installation. Explore opens on the list, بازی‌ها includes discovery and the shelf, and creation uses a conversational form. Remaining screen structure, labels and example URLs below are proposed for prototype testing.

## Mobile navigation

Read from the right edge of the bottom bar. Four destinations preserve their own browsing position. The center action opens a draft above the current screen. Cancel returns to the starting point.

| Position from right | Label | Purpose | Children |
| --- | --- | --- | --- |
| 1 | پیدا کن | Find a gathering | List, map, filters, café card, table details |
| 2 | قرارهام | Check commitments | Upcoming, pending, hosting, table updates |
| 3 | میز بچین | Start a draft | Plan, seats and costs, preview, publish |
| 4 | بازی‌ها | Discover and manage games | همه بازی‌ها, قفسه من, bilingual search, game details, relationship picker |
| 5 | پروفایل | Manage identity | Edit nickname, avatar, city, tags, preferences, privacy and alert settings |

Notifications live in the header and open the affected table or game. On wider screens keep the same labels and show map and results side by side where space allows.

## Screen map and access

| Entry | Access | What opens next |
| --- | --- | --- |
| Explore / | Public | Start with the list. Switch to map without clearing time, area, game or price. A café marker opens a compact card with venue details, games and tables when known. |
| Table /tables/:id | Public for public tables | One shareable detail page. Visitors see the plan and joining rule. Participants get updates and withdrawal controls. Hosts get edit, requests, reservation and cancellation controls. |
| Games /games | Public | همه بازی‌ها opens bilingual search. قفسه من opens the personal shelf. |
| Game /games/:id | Public | Persian and English names, cover, player count, aggregate interest, matching tables, shelf actions and creation shortcut. |
| Sign in /signin | Guest | Private phone verification, then nickname and city for new users. Return to the originating action. |
| My tables /me/tables | Signed in | Show each table once with status and host role. Filters can overlap. Open the same table detail page from every filter. |
| Create /tables/new | Draft before sign-in | Carry over game, café or explicit filters. Sign in before publishing. |
| Shelf /me/shelf | Signed in | Filter by relationship. A game can appear in several filters. Reuse the same game page and picker as onboarding. |
| Profile /me | Signed in | Edit profile and account settings. No nearby people directory. |
| Alerts /me/alerts | Signed in | Requests, changes, cancellations and opted-in game matches. |

Keep filters, relationship selection and café cards lightweight. Browser Back closes the current panel before leaving its parent. Preserve filters, scroll position and map area when returning from details. A denied location prompt leaves manual city and neighborhood selection available.

## Three journeys to implement from the [page guide](pages/README.md)

### 1. Find a seat, including from Telegram

1. Browse Thursday tables or open a shared URL directly in the browser. No installation or registration wall.
2. Read the game, time, place, teaching, seats, total known costs, unresolved fees, café reservation and joining rule. Keep the roster private.
3. Tap **پایه‌ام**. If signed out, verify and return to this table. Defer the optional three-game step for this entry path.
4. Recheck availability and any changed costs before confirming. A full or cancelled table offers similar gatherings. Never silently join after sign-in.
5. Show a pending request or a seat confirmation according to the rule. Open **قرارهام** to check changes or withdraw.

### 2. Turn shelf interest into a gathering

1. From ordinary signup, optionally select up to three games and assign independent relationships. From an empty shelf, offer the same bilingual search without the three-game cap.
2. Open a game and see matching tables. With zero matches offer **میز بچین** first and optional alerts second. When filters alone hide results, also offer to clear them.
3. Carry the game and city into the draft. A game alone qualifies within a city. No time or venue is invented.
4. Preview what others will see, publish, share the URL and manage the plan through **قرارهام**.

### 3. Start with tonight or a café

1. Tap an editable phrase in the conversational form and choose tonight, or open a café on the map and start there.
2. Require a city plus at least one of time, place or game. Leave the other details flexible. A café selection alone never implies a reservation.
3. Add existing players, capacity, preferences, teaching, costs and reservation status as known. Preview missing details explicitly.
4. Publish. When time or place changes, surface an update to participants and ask them to reconfirm tentative interest.

## Keep these states separate

| Question | Proposed states |
| --- | --- |
| Is the plan settled? | Forming, scheduled, cancelled, completed |
| Is there room? | Capacity undecided, seats available, full |
| Am I in? | Interested, pending approval, seat confirmed, declined, withdrawn |
| Is the café booked? | Unknown, unreserved, pending, host reports reserved, unnecessary |

For example, a confirmed seat can belong to a table with an unreserved café. Show both facts. If connectivity drops during a request, check its status before offering a retry. Never present an offline submission as a confirmed seat.

## First usability check

Give a new player a shared table link. Ask them to join, find the table again and explain their seat, cost and café status. Give a collector a game with no matches and observe whether they can publish a flexible plan unaided. Compare instant join and approval before choosing a default. See [pilot decisions](pilot.md) for visibility, coordination and eligibility questions.
