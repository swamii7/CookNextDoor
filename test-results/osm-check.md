# OpenStreetMap check — 2026-12-15

**All five HTTP checks passed from the workspace.** Place search, PIN search and reverse lookup returned Panvel-area data; the requested tile returned a PNG. This checks connectivity and responses, not visual rendering on a device, production IP access, or sustained traffic. No app code changed.

## Shell checks

The development API was initially stopped, so it was started for this check. Requests used curl against `https://$REPLIT_DEV_DOMAIN` with the paths below. Lookups were spaced more than one second apart. Coordinates are latitude, longitude.

| GET | HTTP | Result |
|---|---:|---|
| `/api/geo/search?q=Panvel` | 200 | JSON, three results listed below |
| `/api/geo/search?q=410206` | 200 | JSON, one result: 410206, Panvel, Panvel Subdistrict, Raigad, Maharashtra, India (18.994269, 73.1145247) |
| `/api/geo/reverse?lat=18.99&lng=73.11` | 200 | `{"label":"New Panvel, Panvel","lat":18.99,"lng":73.11}` |
| `https://nominatim.openstreetmap.org/search?q=Panvel&format=json` | 200 | JSON; first result Panvel, Panvel Subdistrict, Raigad, Maharashtra, India (18.9895249, 73.1221935) |
| `https://tile.openstreetmap.org/12/2891/1839.png` | 200 | `image/png`, 10,390 bytes |

Panvel search through the API:
1. Panvel, Panvel Subdistrict, Raigad, Maharashtra, India (18.9895249, 73.1221935)
2. Panvel (Suburban), Panvel Station Road, New Panvel, Panvel, Panvel Subdistrict, Raigad, Maharashtra, 410206, India (18.9910971, 73.1205846)
3. Panvel, Panvel Station Road, New Panvel, Panvel, Panvel Subdistrict, Raigad, Maharashtra, 410206, India (18.9894239, 73.122695)

Both direct curl checks used `-A 'Cook-Next-Door/1.0 (neighborhood home-chef marketplace)'`, the API’s exact Nominatim User-Agent. Actual tile requests come directly from the client and use its default User-Agent, not this server header.

## API Server workflow logs

Current development run, 10:17:56–10:17:59 server log time: search 200 (437 ms), search 200 (207 ms), reverse 200 (154 ms). No geocoding/Nominatim errors, 403, 429 or geo 502 in the available log. This is not proof of no historical failures: the route handlers catch upstream exceptions and send a generic 502 without logging the upstream status. Direct curl calls and client tile traffic do not pass through the API.

## File inventory

Case-insensitive source search across the three requested artifact directories for `openstreetmap|nominatim|tile.openstreetmap|leaflet|react-leaflet|maplibre|react-native-maps|photon|geocode|User-Agent`, plus related search callers. Paths below relative to each artifact. No MapLibre or Photon implementation found.

### artifacts/api-server
- `src/lib/geocode.ts` — only direct server-side Nominatim caller. Search `/search` uses jsonv2, India filter, up to five results, viewbox 72.7,19.4,73.2,18.8 (bias, not a hard boundary), no address details. Area names and PIN codes use the same text search. `/reverse` uses jsonv2, zoom 16, English, address details, rounds lat/lng to three decimals before sending and composes an area/city label. Both use the User-Agent above, Accept application/json, no contact email, 8-second timeout. Separate per-process memory caches, 10-minute TTL and 500 entries each, oldest insertion evicted. Search keys trimmed/lowercased, reverse keys rounded; empty results and null labels also cached. No explicit global throttle, per-user geo rate limit, concurrent-request coalescing or retry found.
- `src/routes/geo.ts` — validates `GET /api/geo/search?q=` and `/api/geo/reverse?lat=&lng=`; 400 invalid input, 404 unnamed reverse result, 502 lookup failure. `src/routes/index.ts` mounts the router under the API. No separate PIN provider.
- `src/lib/geocode.test.ts` — tests label extraction locally, not external connectivity.
- `src/routes/chef-auth.ts` — uses local `approximateLocation` to offset chef coordinates on creation. No geocoding HTTP call.
- `src/routes/chefs.ts` — same local coordinate offset on update. No geocoding HTTP call.

### artifacts/cooknextdoor (browser)
- `package.json` — Leaflet, React Leaflet and Leaflet types; no requests itself.
- `public/robots.txt` — `User-agent: *` crawler rule only, not an outbound HTTP header.
- `src/components/discover-map.tsx` — Leaflet Discover and order pickup MiniMap; direct browser OSM raster tiles.
- `src/components/mini-map.tsx` — KitchenMap for address previews and test-order pickup; direct browser OSM tiles.
- `src/pages/customer/community.tsx` — Leaflet community markers/popups, direct browser OSM tiles.
- `src/components/map-viewport.tsx` — recenters Leaflet; no independent service request.
- `src/lib/location.ts` — browser geolocation then API reverse lookup; falls back to Current location if naming fails. Chosen location held in memory and localStorage, not a general geocode cache.
- `src/components/location-bar.tsx` — explicit search via API for area, landmark or PIN (minimum three trimmed characters).
- `src/components/address-search.tsx` — saved-address search via API, minimum three characters, React Query 60-second stale time, retries off. Used in `src/components/market/account-sections.tsx`.
- `src/pages/chef-preregister.tsx` — separate six-digit PIN format validation, not a geographic lookup.

### artifacts/cooknextdoor-mobile
- `package.json` — declares react-native-maps; no runtime imports found for it in this scan.
- `components/CustomerMap.native.tsx` — device WebView loads Leaflet 1.9.4 CSS/JS from unpkg and tiles directly from OSM, with attribution.
- `components/CustomerMap.web.tsx` — browser iframe uses `www.openstreetmap.org/export/embed.html` with Mapnik; OSM handles the underlying tiles. CustomerMap used in `app/(tabs)/community.tsx` and `app/addresses.tsx`.
- `app/(tabs)/index.tsx` — device/browser to API location search, three-character minimum, 350 ms debounce.
- `app/addresses.tsx` — saved-address search to API, three-character minimum, no explicit debounce on the search field.
- `components/AddressSearch.tsx` — reusable API search, three-character minimum, 400 ms debounce, skips selected text; no active importer found. These mobile searches use React Query without their own explicit stale time. No mobile Nominatim reverse call found.

## Traffic considerations

Browser/WebView tile clients use platform HTTP caching and default headers; no app-defined tile cache, contact email, or central tile rate limiter found. Direct tile template: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`. Nominatim calls go through the API, not directly from those clients. The caches and input delays do not enforce a service-wide request rate. Search-as-you-type and unthrottled cache misses are risks under the [public Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) (no client autocomplete, absolute maximum one request per second). Passing these isolated checks does not establish compliance or capacity.
