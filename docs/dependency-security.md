# Dependency remediation

## Current remediation — 2026-10-28

All 74 requested finding/version pairs are remediated: 73 by upstream package
updates and one by a mandatory local patch. The dependency scanner now reports
**0 critical, 0 high, 1 moderate, 0 low**. The remaining version-based entry is
Deepmerge (GHSA-gcqx-w48m-w2h4); its latest release is still 4.3.1, and the
scanner does not inspect pnpm patch contents. This is **not a zero-finding
version audit**. No advisory suppressions or release-age/firewall bypasses
were used.

| Package | Remediation |
| --- | --- |
| Pillow | Explicit `>=13.0.0` floor in pyproject.toml; uv.lock resolves 13.0.0, covering all 44 requested Pillow advisories. |
| body-parser | Express 5.3.0 and a compatible 2.4.0 security floor. |
| Undici | Separate 6.29.1 and 7.30.1 minimums preserve consumers' major APIs. |
| Vite | 7.3.7 for both web artifacts and the transitive Vitest copy. |
| node-forge | Upstream 1.4.1 minimum replaces the local 1.4.0 patch; existing malformed-signature tests still pass. |
| Zod | 4.6.7 minimum; Orval now generates Zod 4 validators. Resolver and validation-error companion packages updated for Zod 4 compatibility. No Zod 3 release has the fix. |
| qs | 6.16.1 minimum. |
| fast-uri | Compatible 3.1.9 minimum. |
| @vitest/mocker | Vitest 4.1.12 supplies the fixed mocker. |
| Deepmerge | Patch source, CJS, and UMD: reject `__proto__`, `constructor`, and `prototype` independently of the target's prototype, and guard the target-copy path as well as the source path. |

The one-day release-age protection stays enabled. The newest node-forge and qs
releases were too recent to install under that policy; the preceding patched
releases were used instead.

### Deepmerge advisory verification

GHSA-gcqx-w48m-w2h4 has no upstream fixed release; npm's latest is still
4.3.1. Retain the existing mandatory patch rather than downgrading, changing
package versions artificially, or suppressing the advisory. The installed CJS
and UMD entrypoints are covered by
`scripts/tests/dependency-deepmerge.test.mjs`, including null-prototype targets,
targets with their own dangerous keys, `clone: false`, rejection before getter
evaluation or custom merge callbacks, and recursive object/array cloning.
These tests supplement the existing merge compatibility checks. A version-only
scanner will continue to report the package until an upstream fix is adopted.

### Verification

- Frozen-lockfile forced reinstall, followed by all 16 dependency behavior and
  regression tests: passed. Tests exercise real consumer resolution, not stale
  virtual-store directories. In particular, do not assume that an existing
  `patch_hash` directory proves its contents were patched.
- Full workspace typecheck: passed.
- API tests: all 124 tests in 24 files passed.
- API, web and canvas production builds: passed. Existing web sourcemap and
  chunk-size warnings remain.
- Expo production exports for web, Android and iOS: passed. This is dependency
  compatibility verification only, not new mobile product development or native
  device testing. Generated bundles remain in ignored generated-artifacts/.
- Regenerated API validators: all exported schemas exercised against their
  consuming Zod runtime, including successful health-response parsing.
- Pillow PNG/JPEG/WebP/TIFF round trips and ReportLab/PyMuPDF PDF image
  embedding/rendering: passed.

To recheck: `pnpm test:dependency-security`, `python
scripts/tests/dependency-python-smoke.py`, `pnpm run typecheck`, and
`pnpm --filter @workspace/api-server test`. The regression tests deliberately
keep requiring the Deepmerge patch until a fixed upstream version replaces it.

## Previous remediation — 2026-10-08

All 17 requested finding/version pairs have a remediation: 14 are covered by
upstream releases or dependency removal, and three by mandatory local security
patches. Two of the 14 (proxy-addr and shell-quote) were already fixed in the
starting lockfile and their security floors are retained.

The Replit dependency scanner initially reported 15 active findings
(8 high, 7 moderate). After remediation it reports **3 version-based findings:
2 high and 1 moderate**, for braces, node-forge, and sprintf-js. Their latest
published releases are still vulnerable; the scanner does not account for
pnpm patch contents. This is **not a clean version audit**. No scanner ignores,
fake version bumps, registry bypasses, or release-age bypasses were added.

| Package / requested advisory | Remediation |
| --- | --- |
| proxy-addr / GHSA-jqcg-44mw-7w3h | Retain 2.0.8 security floor. |
| image-size / GHSA-5p2g-fcmc-qvqq, GHSA-w3rx-r6r6-pgpr | 2.0.4; patch both Metro 0.83.3 and 0.83.7 to use the named imageSize export and read filesystem image paths into buffers. Non-image assets are not read for dimension detection. |
| source-map-js / GHSA-68fv-2mgg-jv7q | 1.2.2 security floor. |
| node-forge / GHSA-86w9-cpqp-85rv | Patch RSA verification to enforce the exact nested DigestAlgorithm element count (OID alone, or OID plus an empty NULL parameter); reject all extra elements and invalid parameter content. |
| shell-quote / GHSA-pqg4-j6r4-53mv | Retain 1.11.0 security floor. |
| braces / GHSA-vfj7-8cjw-p6xm | Patch parser brace/parenthesis nesting and iteratively check AST depth before compile, expand, and stringify. Depth is bounded at 128, with an explicit controlled error instead of native stack exhaustion. |
| uuid 3.4.0, 7.0.3, 8.3.2 / GHSA-w5hq-g745-h8pq | Upgrade remaining consumers to 11.1.1, which retains CommonJS and adds buffer bounds checks. Jayson no longer depends on uuid. |
| stream-json / GHSA-528h-pc64-c93x, GHSA-hqr4-qq8f-hg3x, GHSA-mjw6-4jj6-33hc | Upgrade Jayson 4 to 5.0.0, removing stream-json entirely rather than forcing its incompatible 3.x API into a 1.x consumer. |
| sprintf-js / GHSA-hp3w-g68c-fv3c | Patch numeric precision to clamp at the native API maximum of 100 (minimum 1 for toPrecision). Valid formats are preserved; excessive precision no longer throws native RangeError. |
| fast-copy / GHSA-jggr-w7fw-pc2j | 4.1.2 security floor. |
| postcss-selector-parser / GHSA-rj75-hqrm-r3gf | 7.1.6; verify the Tailwind typography consumer and long flat selectors. |
| decode-uri-component / GHSA-vcc3-ghjq-m6fr | 0.5.0; patch query-string 7 to consume its default ESM export. Node 24 supports require(ESM), and Expo exports verify the bundler path. |

### Patch maintenance

`pnpm-workspace.yaml` registers every committed patch under
`patchedDependencies`; pnpm includes content hashes in the lockfile and applies
them during frozen installs. Do not edit installed node_modules or delete a
patch without replacing its fix and rerunning the tests. Local patches must
stay visible to vulnerability tracking until upstream publishes fixes.

The intentional behavior changes are rejection of excessively nested brace
patterns, strict rejection of malformed signature metadata, and bounded
numeric formatting precision. Expo SDK, React, and React Native are unchanged.

### Current verification

- `pnpm test:dependency-security`: targeted exploit regression and consumer
  compatibility tests, including malformed image parsing in timeout-isolated
  subprocesses, forged signature metadata, deep brace ASTs, UUID bounds,
  malformed URI input, fast-copy depth errors, indexed source-map offsets,
  long selectors, Jayson browser JSON-RPC, and both Metro asset pipelines.
- API: 31 tests passed; production bundle built.
- `pnpm typecheck`: all workspace packages passed.
- Web and canvas production builds passed with their required PORT/BASE_PATH.
- `pnpm --filter @workspace/cooknextdoor-mobile exec expo export --platform all
  --output-dir /tmp/cooknextdoor-security-export`: iOS, Android, and web exports
  passed, including image and font assets. This is not a device test or an
  Xcode/Gradle native binary build.
- Frozen lockfile install passed; all four managed workflows reached running
  state; the public web preview rendered correctly.
- Existing Clerk peer-range/development-key warnings and the empty image-source
  browser warning are unrelated to these dependency fixes.

## Historical remediation — 2026-10-05

The sections below record the earlier audit, **not the current unresolved
findings**. The current remediation above supersedes their remaining-risk notes.

## Audit result

`pnpm audit --json` across the complete workspace (including development tools):

| Severity | Before | After |
| --- | ---: | ---: |
| Critical | 0 | 0 |
| High | 54 | 4 |
| Moderate | 23 | 5 |
| Low | 1 | 0 |

These are advisory entries, not distinct vulnerable packages. This is **not a
clean audit**; publishing may still flag the remaining entries. No advisories
were ignored and no publishing checks, registry protections, or minimum release
age settings were disabled.

## Owners and changes

| Direct owner | Exposure | Remediation |
| --- | --- | --- |
| API `express` | Runtime request/query parsing | Refreshed `qs` to 6.16.0 or newer within Express's supported range. |
| API `http-proxy-middleware` | Production Clerk proxy | Updated 4.1.1 → 4.2.0. Remaining `braces` finding is discussed below. |
| API `vitest` | Tests/dev tooling | Updated 4.1.10 → 4.1.11, including its mocker. |
| API-spec `orval` | Build-time schema loading and generation | Updated the initial working-tree 8.21.0 → 8.39.0; refreshed its parser, `fast-uri` and YAML chain. Selected the actual consumer manifests and explicitly targeted React Query v5 and Zod v3 instead of relying on generator defaults. |
| Web and canvas `vite` | CSS/build tooling | Refreshed supported transitive packages, including PostCSS and nanoid. |
| Mobile `@expo/cli` / `expo` | Metro, configuration parsing, development server, code signing | Aligned explicit CLI 54.0.23 → 54.0.27 with SDK 54's CLI, keeping Expo/React Native native versions unchanged. Refreshed YAML, XML, brace expansion, undici, and related tooling. |
| Mobile `@expo/ngrok` | Optional development tunnel tooling | Updated to 4.1.3; `http-cache-semantics` is now 4.3.0, removing its high finding. The app's normal dev command uses the platform proxy, not ngrok. |
| Mobile `@babel/core` | Build-time compilation | Refreshed browserslist and baseline-browser-mapping. |
| Mobile `expo-router` | App routing | Updated within SDK 54's compatible 6.0 range to 6.0.24. |

The only new dependency override is `postcss@<8.5.23` → `^8.5.23`
(resolved 8.5.28). Expo SDK 54's metro-config pins PostCSS to the vulnerable
8.4 line. The 8.5 line preserves its public API; both native bundles and web
builds were checked. Other fixes use normal parent upgrades or lockfile
refreshes within declared ranges.

## Remaining high entries

### `image-size` 1.2.1 — two advisories

- GHSA-5p2g-fcmc-qvqq and GHSA-w3rx-r6r6-pgpr.
- Owner: mobile `@expo/cli` / `expo` → `@expo/metro` → `metro` → `image-size`.
- Fixed upstream in 2.0.3+, but **not a drop-in override**: Metro in SDK 54
  calls the CommonJS function with both file paths and buffers. Version 2
  changes exports and separates asynchronous file-path loading.
- Reachability: build/dev-time parsing of repository image assets, not customer
  image uploads at API runtime. Only use trusted repository assets meanwhile.
- Next action: upgrade to a compatible Metro/Expo SDK that consumes the fixed
  API, or backport the parser fixes with dedicated malformed-image tests.
  Do not blindly override 1.x with 2.x.

### `node-forge` 1.4.0 — one advisory

- GHSA-86w9-cpqp-85rv: permissive RSA signature verification.
- Owner: mobile `@expo/cli` → `node-forge`; used by Expo certificate/signing
  tooling. No patched upstream release was available during this audit.
- This is not an API dependency or an application authentication implementation.
  Certificate-processing/signing workflows still need separate review; build
  success does not demonstrate resistance to malicious certificates.
- Next action: adopt an upstream fix when available or replace the affected
  tooling with a supported implementation. Do not remove signing checks.

### `braces` 3.0.3 — one advisory

- GHSA-vfj7-8cjw-p6xm: stack exhaustion from deeply nested patterns.
- Owner: API `http-proxy-middleware` → `micromatch` → `braces`. Also present
  in developer tooling. Latest middleware still has this dependency and no
  fixed `braces` release was available.
- The application's Clerk proxy does not supply `pathFilter` glob patterns.
  The middleware's default `/` takes the plain-string prefix branch, not the
  micromatch branch. A request URL is not interpreted as the glob pattern.
  Consequently the identified API usage does not expose this parser to
  attacker-controlled patterns. This is reachability analysis, not suppression.
- Next action: adopt a patched dependency when available; do not introduce
  user-controlled glob configuration in the meantime.

## Remaining moderate entries

- `uuid`: Expo xcode tooling, ngrok, and Solana's `jayson`. Fix requires
  moving old major versions to 11.1.1+; do not globally override different
  major APIs. The advisory concerns caller-supplied buffers in v3/v5/v6.
- `decode-uri-component`: `expo-router` → `query-string`. This is a client
  routing/deep-link input risk. Fix requires 0.5.0+ rather than the parent's
  current 0.2 range.
- `stream-json`: `@solana/web3.js` → `jayson`, fixed in 3.5.0+ rather than
  the current 1.x range. No Solana or bs58 imports were found in application
  sources; consider removing unused template dependencies in separate work.

The five moderate entries include multiple dependency paths. They are not
automatically safe simply because some are in development dependencies.

## Verification

- `pnpm --filter @workspace/api-server run build`: passed.
- `pnpm --filter @workspace/api-server test`: 5 files / 31 tests passed.
- `PORT=5173 BASE_PATH=/ pnpm --filter @workspace/cooknextdoor run build`: passed.
- `PORT=5174 BASE_PATH=/__mockup/ pnpm --filter @workspace/mockup-sandbox run build`: passed.
- `pnpm --filter @workspace/cooknextdoor-mobile run build`: passed; production
  iOS and Android JS bundles, manifests and 49 assets generated. This does not
  constitute an Xcode/Gradle native binary build or device test.
- `pnpm --filter @workspace/api-spec exec orval --config ./orval.smoke.config.ts`:
  exercises both real generators in a temporary directory without changing
  checked-in generated clients.
- Generated Zod output was compiled with TypeScript (`--module commonjs
  --target es2022 --moduleResolution node --strict --skipLibCheck`) using a
  temporary `node_modules` symlink to `lib/api-zod/node_modules`. Importing the
  compiled module and calling `safeParse(undefined)` on all 61 exported schemas
  passed; `HealthCheckResponse.parse({status: "ok"})` also passed. This checks
  actual Zod 3 runtime compatibility, not only successful code generation.
- Restored the 22 referenced PNGs removed by an earlier asset-refresh change;
  the dependency update does not require deleting product images.
- Restarted all four affected workflows; all reached running state.
- `/api/healthz` returned `{"status":"ok"}`; public web screenshot rendered.
- Existing React/Clerk peer-range warnings, a web source-map/chunk-size warning,
  and an empty image-source browser warning remain outside this change.
- The separate workspace typecheck repair was not attempted. Build success
  should not be represented as a successful full workspace typecheck.

To recheck: run `pnpm audit --json` and inspect every remaining entry. Do not
add ignores to achieve a zero count.
