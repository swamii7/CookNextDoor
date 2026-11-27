import jwt from "jsonwebtoken";
import { logger } from "./logger";

const DOORDASH_API_BASE = "https://openapi.doordash.com/drive/v2";

export class DoorDashNotConfiguredError extends Error {
  constructor() {
    super(
      "DoorDash credentials are not configured (DOORDASH_DEVELOPER_ID, DOORDASH_KEY_ID, DOORDASH_SIGNING_SECRET)",
    );
    this.name = "DoorDashNotConfiguredError";
  }
}

export class DoorDashApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(`DoorDash API error ${status}: ${JSON.stringify(body)}`);
    this.name = "DoorDashApiError";
  }
}

export function isDoorDashConfigured(): boolean {
  return Boolean(
    process.env.DOORDASH_DEVELOPER_ID &&
      process.env.DOORDASH_KEY_ID &&
      process.env.DOORDASH_SIGNING_SECRET,
  );
}

function makeJwt(): string {
  const developerId = process.env.DOORDASH_DEVELOPER_ID;
  const keyId = process.env.DOORDASH_KEY_ID;
  const signingSecret = process.env.DOORDASH_SIGNING_SECRET;
  if (!developerId || !keyId || !signingSecret) {
    throw new DoorDashNotConfiguredError();
  }
  return jwt.sign(
    {
      aud: "doordash",
      iss: developerId,
      kid: keyId,
      exp: Math.floor(Date.now() / 1000 + 300),
      iat: Math.floor(Date.now() / 1000),
    },
    Buffer.from(signingSecret, "base64"),
    { algorithm: "HS256", header: { "dd-ver": "DD-JWT-V1" } as never },
  );
}

async function ddFetch(
  path: string,
  init: { method: string; body?: unknown },
): Promise<Record<string, unknown>> {
  const res = await fetch(`${DOORDASH_API_BASE}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${makeJwt()}`,
      "Content-Type": "application/json",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new DoorDashApiError(res.status, body);
  }
  return body;
}

export interface DeliveryQuoteResult {
  externalDeliveryId: string;
  /** Fee in dollars */
  fee: number;
  currency: string;
  durationMinutes: number | null;
}

export interface DispatchResult {
  deliveryId: string;
  trackingUrl: string | null;
  status: string;
}

/**
 * Requests a delivery quote. `externalDeliveryId` must be unique per quote;
 * accepting the quote (dispatching) reuses the same id.
 */
export async function createQuote(params: {
  externalDeliveryId: string;
  pickupAddress: string;
  pickupPhone: string;
  pickupBusinessName: string;
  dropoffAddress: string;
  dropoffPhone: string;
}): Promise<DeliveryQuoteResult> {
  const body = await ddFetch("/quotes", {
    method: "POST",
    body: {
      external_delivery_id: params.externalDeliveryId,
      pickup_address: params.pickupAddress,
      pickup_phone_number: params.pickupPhone,
      pickup_business_name: params.pickupBusinessName,
      dropoff_address: params.dropoffAddress,
      dropoff_phone_number: params.dropoffPhone,
    },
  });
  const feeCents = typeof body.fee === "number" ? body.fee : NaN;
  if (!Number.isFinite(feeCents)) {
    throw new DoorDashApiError(200, body);
  }
  const duration =
    typeof body.duration === "number" ? Math.round(body.duration) : null;
  return {
    externalDeliveryId: String(body.external_delivery_id ?? params.externalDeliveryId),
    fee: feeCents / 100,
    currency: String(body.currency ?? "USD"),
    durationMinutes: duration,
  };
}

/** Accepts a previously created quote, dispatching a Dasher. */
export async function acceptQuote(params: {
  externalDeliveryId: string;
  tip?: number;
}): Promise<DispatchResult> {
  const body = await ddFetch(
    `/quotes/${encodeURIComponent(params.externalDeliveryId)}/accept`,
    {
      method: "POST",
      body:
        params.tip && params.tip > 0
          ? { tip: Math.round(params.tip * 100) }
          : {},
    },
  );
  return {
    deliveryId: String(body.external_delivery_id ?? params.externalDeliveryId),
    trackingUrl: typeof body.tracking_url === "string" ? body.tracking_url : null,
    status: String(body.delivery_status ?? "created"),
  };
}

/**
 * Creates a delivery directly (no prior quote). Used when the chef marks the
 * order ready and no valid quote exists anymore (quotes expire in ~5 min).
 */
export async function createDelivery(params: {
  externalDeliveryId: string;
  pickupAddress: string;
  pickupPhone: string;
  pickupBusinessName: string;
  pickupInstructions?: string;
  dropoffAddress: string;
  dropoffPhone: string;
  orderValue: number;
}): Promise<DispatchResult> {
  const body = await ddFetch("/deliveries", {
    method: "POST",
    body: {
      external_delivery_id: params.externalDeliveryId,
      pickup_address: params.pickupAddress,
      pickup_phone_number: params.pickupPhone,
      pickup_business_name: params.pickupBusinessName,
      pickup_instructions: params.pickupInstructions || undefined,
      dropoff_address: params.dropoffAddress,
      dropoff_phone_number: params.dropoffPhone,
      order_value: Math.round(params.orderValue * 100),
    },
  });
  return {
    deliveryId: String(body.external_delivery_id ?? params.externalDeliveryId),
    trackingUrl: typeof body.tracking_url === "string" ? body.tracking_url : null,
    status: String(body.delivery_status ?? "created"),
  };
}

/** Fetches the current status of a delivery. */
export async function getDelivery(externalDeliveryId: string): Promise<{
  status: string;
  trackingUrl: string | null;
}> {
  const body = await ddFetch(
    `/deliveries/${encodeURIComponent(externalDeliveryId)}`,
    { method: "GET" },
  );
  return {
    status: String(body.delivery_status ?? "unknown"),
    trackingUrl: typeof body.tracking_url === "string" ? body.tracking_url : null,
  };
}

export { logger as doordashLogger };
