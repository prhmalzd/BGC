# بچینیم · Bechinim

Bechinim helps people in Tehran turn “I want to play” into a seat at a board game table. A player should be able to join without introducing themselves to a group of strangers.

**Stage** · Phase 8 editable profiles, settings and in-app alerts are implemented. Local browser and regression checks for Phases 6–8 are deferred.

## Local development

Use Node 22.14 or newer (prefer a maintained LTS). From this directory in PowerShell:

```powershell
npm.cmd ci
Copy-Item apps/api/.env.example apps/api/.env
npm.cmd run generate
```

In the first terminal, start the local persistent PostgreSQL-compatible PGlite database with PostGIS and automatic SQL migrations.

```powershell
npm.cmd run db:local
```

In a second terminal:

```powershell
npm.cmd run db:seed
npm.cmd run dev
```

Open [local app](http://127.0.0.1:5173) or [API documentation](http://127.0.0.1:5173/api/docs). Development connection status is available at [/dev-status](http://127.0.0.1:5173/dev-status). Run `npm.cmd run db:seed` again whenever you want to refresh dates for the three fictional scheduled gatherings. The sample thumbnail illustrations are original stand-ins for licensed game covers.

Local mobile verification requires `AUTH_DEV_MODE=true` in apps/api/.env. Choose Profile and use a fictional Iranian mobile number such as 09991234567. The local verification code appears on the screen. Production mode disables test-code delivery and needs a real SMS adapter before launch. Run `npm.cmd run smoke:auth` against the local running app to exercise an isolated fictional account.

Run `npm.cmd run smoke:participation` against the running local app for isolated host/player tests of publication, authorization, duplicate requests, simultaneous joins and approvals, withdrawal, change history and cancellation. It cancels the test gatherings afterwards. The PGlite test uses its local connection model. Repeat concurrency checks on standalone PostgreSQL before the pilot.

For an existing checkout, restart the local database to apply new migrations. Run `npm.cmd run generate` with the API stopped, then seed and start the app as above. Open [بازی‌ها](http://127.0.0.1:5173/games), search for روت or Root, and open its detail page. Sign in to edit relationships and filter the result in [قفسه من](http://127.0.0.1:5173/me/shelf).

Open [پروفایل](http://127.0.0.1:5173/me) to edit your display name, bio, preset avatar, roles and play style. Use [تنظیمات](http://127.0.0.1:5173/me/settings) to manage game subscriptions or sign out. With separate fictional accounts, subscribe to a game and publish a new public table for it from the other account. The subscriber receives an in-app alert under the header bell. Joining requests, approval decisions, edits and cancellations also generate alerts. Delivery starts with actions after the migration.

Explore opens in the table list. Choose **کافه‌ها** to browse cafés without map tiles, or **نقشه** to load Leaflet with attributed OpenStreetMap tiles. The local seed includes one fictional café. No paid provider or API key is configured. Public tiles are best-effort and must follow the [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/). Set `VITE_MAP_ENABLED=false` in `apps/web/.env.local` to disable the map, or configure `VITE_MAP_TILE_URL` and `VITE_MAP_ATTRIBUTION` together for another provider. Restart Vite after changing these values.

In another terminal, run `npm.cmd run smoke` against the running development server and `npm.cmd test` for independent database checks. Stop the development server before running `npm.cmd run build` or regenerating Prisma on Windows, where the running API locks its query engine DLL.

For a full PostgreSQL/PostGIS server, stop PGlite first, then use `npm.cmd run db:up`, `npm.cmd run db:migrate` and `npm.cmd run db:seed`. Docker must be installed. The PGlite path is for local development and does not establish real PostgreSQL concurrency behavior.

## Project guide

Start with the [MVP page guide](docs/pages/README.md) for individual screen specs and acceptance checks.

- [Vision, audience and research](docs/vision.md) explains the problem and what we still need to learn.
- [MVP and player journeys](docs/mvp.md) describes the experience we agreed to prototype.
- [Information architecture](docs/architecture.md) maps Persian navigation, screens, shared links and player flows.
- [Technical architecture proposal](docs/technical-architecture.md) covers the stack, repository, data model and build order.
- [UX research](docs/ux-research.md) compares published examples and defines the first Persian usability tasks.
- [Approved MVP discovery wireframe](docs/wireframes/discovery-2.png) shows the chosen homepage and table card layout.
- [Design system](docs/design-system.md) records shared typography, tokens, components and navigation.
- [Brand and Persian language](docs/brand.md) documents the logo and records our vocabulary.
- [Open decisions and pilot](docs/pilot.md) separates design proposals from commitments.

The documents record our agreements so far. Examples illustrate behavior. Items labeled **Proposed** or **Open** need a decision or a test before we treat them as requirements.

## Path to launch

Use the written specs and approved discovery layout for the first coded prototype. Test with players and café contacts in Tehran before the live pilot.
