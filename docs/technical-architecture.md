# Bechinim technical architecture · proposal

Scope: [MVP page guide](pages/README.md) and [pilot decisions](pilot.md). This is a design proposal. No dependencies or services have been provisioned.

## Deployment and stack

One public origin serves the responsive PWA and routes /api/v1 to one modular Node application. Both use one repository and ship together. Only the API connects to the database. Start with one pilot deployment and automated database backups. Test a restore before inviting real users.

| Area | Proposed choice | Reason |
| --- | --- | --- |
| Runtime | TypeScript strict, Node LTS, npm workspaces | One language and lockfile. Pin compatible versions during setup. |
| Browser | React, [Vite](https://vite.dev/guide/), React Router, Tailwind CSS | Direct table links, reusable RTL components and a small initial list page |
| Data and forms | TanStack Query, React Hook Form, Zod | Separate remote data from editable table drafts. Validate write payloads again on the server. |
| PWA | [vite-plugin-pwa](https://vite-pwa-org.netlify.app/guide/) | Installable shell and offline fallback. Cache versioned static assets only initially. |
| API | NestJS REST with [OpenAPI](https://docs.nestjs.com/openapi/introduction) | Module boundaries and generated browser types. Explicit public and private response shapes. |
| Storage | PostgreSQL, PostGIS, Prisma, reviewed SQL migrations | Relational constraints, transactional seats and spatial searches. Keep specialized SQL inside repositories. |
| Map | [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) loaded on demand | Keep rendering separate from tile provider selection. Preserve manual area search. |
| Tests | Vitest, Testing Library, Playwright and real PostgreSQL integration tests | Test business rules, RTL interactions, deep links and concurrent writes. |

Serve the app shell on direct browser navigation, including /tables/:id. Keep API and asset errors out of that fallback. Use private phone verification through an SMS adapter, server sessions and secure HttpOnly cookies with origin checks for writes. Rate-limit verification, expire challenges, limit attempts and omit secrets and phone numbers from logs. Keep a test sender confined to local development.

## Proposed directory layout

~~~text
apps/
  web/src/
    app/             router, providers, RTL shell
    features/        discover, tables, games, account, alerts
    ui/              shared controls and visual tokens
  api/src/
    modules/         auth, profiles, games, venues, gatherings, alerts, moderation
    infrastructure/  database, SMS, media
  api/prisma/        schema, migrations, fictional seed data
packages/
  contracts/         shared input schemas and generated API types
tests/e2e/           browser journeys
infra/               local PostGIS Compose setup and deployment config
docs/                existing product and UX decisions
assets/              existing brand files
~~~

The API owns authorization and all seat calculations. Keep participation inside gatherings. Share the same list query and filters between map and list. Keep the approved table card in the tables feature. No separate services, Redis or message broker in the first release.

## Relational model

Use UUID identifiers and timestamped migrations. Use gatherings internally for what players call a table.

| Relations | Important fields and rules |
| --- | --- |
| users, sessions, verification_challenges | Unique normalized phone on users. Keep authentication data out of profile responses. |
| profiles, profile_tags | One profile per user, nickname, city, optional avatar and multiple roles. Roles shown on profiles do not grant privileges. |
| cities, areas, cafes, cafe_games | City-scoped areas, public café coordinates, hours, fees, last checked date and optional catalog links. No home or player GPS coordinates. |
| games, game_aliases, user_games | Bilingual names and searchable aliases. Unique user/game pair with independent own, want, teach, played and favorite flags. Keep alert consent separate. |
| gatherings, gathering_games | Host, city, optional area or café, time window, game shortlist, plan state, nullable capacity, external guest count, joining rule, reservation state, revision. |
| gathering_costs | Organizer or venue, fixed, hourly, mandatory order or unknown terms. Integer toman amounts with explicit unit. Unknown never qualifies as free. |
| participations | One current row per gathering/user. Host has a confirmed row. Interest and pending requests consume zero seats. |
| gathering_updates, notifications, game_subscriptions | Versioned plan changes, recipient-specific alerts with deduplication keys, opt-in game matches. Start with in-app alerts on refresh. |
| reports, blocks | Restricted moderation records and unique directed blocks. Resolve visibility and enforcement policy before the pilot. |

### Invariants worth testing first

1. Publishing requires city plus a real time window, a location or at least one linked game. Validate the whole draft in one transaction. “Tonight” is a window in Asia/Tehran. Store instants as timestamptz, preserve approximate time precision and format Persian dates in the UI.
2. Available seats = capacity minus confirmed participation rows minus unnamed guests. Capacity unknown means availability unknown. When the host says three people are coming including themselves, store one confirmed host and two external guests. Four seats leave one free. Replace a guest with a linked account atomically to avoid counting twice.
3. Every acceptance, instant join, withdrawal and capacity edit locks the same gathering row [FOR UPDATE](https://www.postgresql.org/docs/current/sql-select.htm) inside a transaction. Recheck access, status, revision and occupancy after locking. Reject overflow. Deduplicate retries by request key. Write updates and recipient alerts alongside the change. Two simultaneous claims for the last seat must yield exactly one confirmation.
4. Keep plan, occupancy, individual participation and reservation independent. Never queue offline joins. Re-fetch after uncertain writes. Keep a guest draft through same-tab verification, clear after completion and recheck changed terms before submission.
5. Normalize Persian/Arabic variants of ی and ک, whitespace and Latin case for search only. Preserve original display text. Search aliases for روت and Root. Index normalized aliases, city/status/time, game links and participant lookups.
6. Use indexed café points and [ST_DWithin](https://postgis.net/docs/ST_DWithin.html) on geography for distances in metres. Verify [Prisma spatial support](https://www.prisma.io/docs/orm/extensions/postgis) against pinned packages. Use parameterized SQL for geography queries as needed. Keep area-only results approximate and unlocated results in the list.

## First implementation slices

1. Seed fictional Tehran games, cafés and gatherings. Deliver list, filters and a shareable detail page end to end using [option 2](wireframes/discovery-2.png). Verify RTL and direct URL refresh.
2. Add phone verification, draft return, joining and My Tables. Test the final seat race with two independent database connections, repeated requests and unauthorized edits.
3. Add conversational creation, preview, host changes, cancellation and alerts. Complete bilingual game search, shelf relationships and map. Test denied location and missing fee information.
4. Complete privacy, reporting, blocking and moderation before live use. Test offline recovery, session expiry, backups and phone delivery on Tehran networks.

Open choices include SMS provider, map tiles and Persian labels, hosting with PostGIS and backups, game data and cover permissions, moderation and joining policy. Evaluate providers from Tehran before committing. Keep private data out of public cards and shared-link metadata.
