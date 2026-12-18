# Nominatim checks — development

- `artifacts/api-server/src/lib/geocode.ts`: serialized search and reverse in one process-wide queue, 1,100 ms minimum between starts, 8 s maximum queue wait. Identical in-flight requests share work; successful results (including empty ones) bypass the queue on cache hits. Errors are not cached. Set User-Agent `CookNextDoor/1.0 (+https://cooknextdoor.ai)` and Referer `https://cooknextdoor.ai`.
- `artifacts/api-server/src/routes/geo.ts`: log upstream errors before HTTP 502.
- `artifacts/api-server/src/lib/geocode.test.ts`: four new mocked-fetch/fake-timer tests for spacing, identification, coalescing, caching, failure recovery, overload and expiry.
- `artifacts/cooknextdoor-mobile/app/(tabs)/index.tsx`, `artifacts/cooknextdoor-mobile/app/addresses.tsx`, `artifacts/cooknextdoor-mobile/components/AddressSearch.tsx`: shared submit-only search with keyboard or icon, minimum three trimmed characters. Verified handler behavior with a mocked query and inspected the Expo web location picker.
- Website `src/components/location-bar.tsx` and `src/components/address-search.tsx` already require explicit submission and three characters; no changes needed.

API, website and mobile typechecks passed. API `npx vitest run`: 220/220 tests in 34 files passed. After API Server restart, `GET /api/geo/search?q=Panvel` returned HTTP 200 with three results. No version change, GitHub push or publication.

The rate limit applies per API process, not across multiple server replicas.

GitHub `swamii7/CookNextDoor` main: [ecfc57bc4b7e207afc649e106984412e3a6d849e](https://github.com/swamii7/CookNextDoor/commit/ecfc57bc4b7e207afc649e106984412e3a6d849e) — verified only the three mobile search files changed.
