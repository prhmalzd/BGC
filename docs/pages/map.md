# نقشه

[Page guide](README.md) · Explore view · Public

**Goal** — Compare approximate locations with the same results as the list.

**Phase 7 implementation** — Leaflet loads only when the player opens the map. Public café coordinates come from PostGIS. The initial approximate neighborhood markers cover Vanak, Poonak and Sadeghiyeh. Other neighborhood plans and plans without a location stay visible in the list. Filters and the selected place are stored in the URL. A tile failure offers a return to the list. There is no device location request.

## Behavior

- Switch from [Explore](discover.md) without clearing filters. Display table markers and café markers. Use neighborhoods for approximate plans and precise coordinates for public venues only.
- Tap a table for a preview leading to [details](table.md). Tap a café for its [venue card](cafe.md).
- Keep unlocated plans reachable in the list. If location permission is denied, use manual neighborhood selection. Fall back to the list if tiles fail.

## Acceptance check

Switch back and retain filters even after dismissing a marker.
