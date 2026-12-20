# Bechinim · MVP page guide

The [architecture](../architecture.md) defines navigation. This guide expands it into page and interaction specs for implementation. Each row has its own file. Panels and steps stay within the parent flow. Routes are proposals. No further wireframes are planned.

## Shared conventions

- Persian RTL, mobile first. Keep Latin titles and numeric prices readable. Use the [brand vocabulary](../brand.md) and labeled controls.
- Bottom navigation from the right — پیدا کن، قرارهام، میز بچین، بازی‌ها، پروفایل. The center action opens a draft. Back restores the caller, filters and scroll position.
- Browse public content before signing in. Keep phone numbers private. Preserve intent across verification. Recheck permissions before any change.
- Distinguish loading, empty, offline and failed states. Preserve inputs on retry. Show success only after confirmation.
- Keep plan status, capacity, personal attendance and venue booking independent. See [pilot decisions](../pilot.md) for unresolved policies. Checks below are proposed acceptance criteria, not completed tests.


## Explore

| Screen | Entry and access |
| --- | --- |
| [پیدا کن](discover.md) | / · Public |
| [نقشه](map.md) | Explore view · Public |
| [اطلاعات کافه](cafe.md) | Map panel · Public |

## Tables

| Screen | Entry and access |
| --- | --- |
| [قرار بازی](table.md) | /tables/:id · Public for public tables |
| [پایه‌ام](join.md) | Table action · Sign-in required to submit |
| [قرارهام](my-tables.md) | /me/tables · Signed in |
| [میز بچین](create.md) | /tables/new · Guest draft, sign in to publish |
| [پیش‌نمایش قرار](preview.md) | Creation step · Guest draft |
| [مدیریت قرار](manage.md) | Table controls · Host only |
| [خبرهای قرار](updates.md) | Table section · Host and authorized participants |

## Games

| Screen | Entry and access |
| --- | --- |
| [بازی‌ها](games.md) | /games · Public |
| [جزئیات بازی](game.md) | /games/:id · Public |
| [قفسه من](shelf.md) | /me/shelf · Signed in |
| [رابطه‌ام با بازی](relationships.md) | Shared picker · Signed in |

## Account

| Screen | Entry and access |
| --- | --- |
| [ورود](signin.md) | /signin · Guest |
| [شروع کنیم](onboarding.md) | First sign-in · Verified player |
| [پروفایل](profile.md) | /me · Signed in |
| [تنظیمات](settings.md) | Profile section · Signed in |
| [اعلان‌ها](alerts.md) | /me/alerts · Signed in |
| [گزارش و مسدودسازی](report.md) | Context action · Signed in |
