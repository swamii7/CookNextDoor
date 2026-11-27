# Threat Model

## Project Overview

CookNextDoor is a pnpm monorepo for a hyperlocal home-chef marketplace. Its production surfaces are a React/Vite web client in `artifacts/cooknextdoor` and an Express 5 API in `artifacts/api-server`, backed by PostgreSQL through Drizzle in `lib/db`. The application exposes public discovery pages plus customer order flows and chef operational screens for menu management, orders, dashboard metrics, and earnings.

## Assets

- **Order data** — customer names, allergy notes, dish selections, pricing, status history, and pickup area. Exposure leaks sensitive personal and operational information.
- **Chef operational data** — unpublished dishes, quantities, daily order queue, revenue, available payout, and historical earnings. Exposure harms business confidentiality and enables marketplace abuse.
- **Marketplace state** — dish availability, published status, pricing, and order status transitions. Unauthorized modification can disrupt fulfillment or manipulate the marketplace.
- **Application secrets and infrastructure access** — `DATABASE_URL`, any future auth tokens, and API credentials. Compromise would expose or alter all marketplace data.

## Trust Boundaries

- **Browser to API** — all customer and chef interactions cross from an untrusted client into the Express API. The server must authenticate, authorize, and validate every sensitive request.
- **API to PostgreSQL** — route handlers have direct write access to marketplace records. Bugs at the API layer can expose or corrupt all persisted data.
- **Public to customer/chef operational surfaces** — discovery endpoints are public, but order history, chef dashboards, unpublished menu items, and state-changing management actions are higher-trust surfaces that require server-side access control.
- **Production to dev-only artifacts** — `artifacts/mockup-sandbox/**` is a development-only preview environment and should normally be ignored during production scanning unless separate deployment reachability is shown.

## Scan Anchors

- Production API entry: `artifacts/api-server/src/index.ts`, `artifacts/api-server/src/app.ts`, `artifacts/api-server/src/routes/**`
- Shared contract/validation: `lib/api-spec/openapi.yaml`, `lib/api-zod/src/generated/api.ts`
- Shared data layer: `lib/db/src/index.ts`, `lib/db/src/schema/**`
- Sensitive surfaces: chef endpoints (`/chefs/:id/dishes`, `/chefs/:id/orders`, `/chefs/:id/summary`, `/chefs/:id/earnings`), order endpoints (`/orders`, `/orders/:id`, `/orders/:id/status`), dish mutations (`POST/PATCH/DELETE /dishes`)
- Dev-only by default: `artifacts/mockup-sandbox/**`

## Threat Categories

### Spoofing

The current architecture relies on the browser to decide whether a user is acting as a customer or a chef, and the shared API client includes optional bearer-token support without any corresponding server-side verification in the active routes. All non-public API endpoints must require a validated identity, and the server must derive the acting user and role from trusted authentication state rather than path parameters, hardcoded IDs, or client-provided body fields.

### Tampering

Customers and chefs can trigger writes that change dishes, inventory, and order state. The API must ensure only the owning chef can create, edit, publish, or delete that chef's dishes, and only authorized actors can transition an order's status. Order pricing must continue to be computed server-side from trusted dish records, and inventory changes must remain bounded to legitimate purchases.

### Information Disclosure

The API returns order records containing customer names and allergy notes, and chef analytics containing revenue and payout information. Public or cross-tenant access to these responses would expose personal and commercially sensitive data. Responses containing operational or personal data must be scoped to the authenticated owner, and unpublished menu data must not be disclosed to unauthenticated users or other chefs.

### Denial of Service

The public API accepts JSON bodies and can perform repeated database reads and writes for discovery, ordering, and chef operations. Production endpoints that create orders or mutate marketplace state should tolerate abusive traffic with appropriate rate controls and bounded work so unauthenticated or low-trust users cannot exhaust database or application capacity.

### Elevation of Privilege

Chef and customer actions are distinguished only by route selection and request parameters, not by server-enforced privilege checks. This makes broken access control the dominant risk: an attacker could escalate from an anonymous visitor to a chef/operator role by calling mutating endpoints directly or enumerate other users' records by changing numeric IDs. Server-side ownership and role checks are required on every sensitive read and write path.
