import { timingSafeEqual } from "node:crypto";
import { Router, type IRouter } from "express";
import { handleDeliveryEvent } from "../lib/courierDispatch";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/**
 * Verifies the webhook came from DoorDash. DoorDash Drive webhooks
 * authenticate with credentials configured in the Developer Portal (Basic
 * auth or a bearer token). The shared secret lives in
 * DOORDASH_WEBHOOK_SECRET; for Basic auth, configure the portal password to
 * the secret (any username).
 */
function isAuthorized(authHeader: string | undefined): boolean {
  const secret = process.env.DOORDASH_WEBHOOK_SECRET;
  if (!secret || !authHeader) return false;

  if (authHeader.startsWith("Bearer ")) {
    return safeEqual(authHeader.slice(7).trim(), secret);
  }
  if (authHeader.startsWith("Basic ")) {
    const decoded = Buffer.from(authHeader.slice(6).trim(), "base64").toString(
      "utf8",
    );
    // "username:password" — the password carries the shared secret.
    const password = decoded.slice(decoded.indexOf(":") + 1);
    return safeEqual(password, secret);
  }
  return false;
}

/**
 * Receives DoorDash Drive delivery events (courier confirmed, picked up,
 * delivered, cancelled, ...) and applies them to the matching order so
 * tracking is real-time instead of polled.
 */
router.post("/doordash/webhook", async (req, res): Promise<void> => {
  if (!isAuthorized(req.headers.authorization)) {
    logger.warn("Rejected DoorDash webhook with missing/invalid credentials");
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  // Drive v2 events are flat; tolerate a nested `delivery` object too.
  const delivery =
    typeof body.delivery === "object" && body.delivery !== null
      ? (body.delivery as Record<string, unknown>)
      : body;
  const externalDeliveryId =
    typeof delivery.external_delivery_id === "string"
      ? delivery.external_delivery_id
      : null;
  const status =
    typeof delivery.delivery_status === "string"
      ? delivery.delivery_status
      : null;
  const trackingUrl =
    typeof delivery.tracking_url === "string" ? delivery.tracking_url : null;

  if (!externalDeliveryId || !status) {
    res.status(400).json({ error: "Missing external_delivery_id or delivery_status" });
    return;
  }

  try {
    await handleDeliveryEvent({ externalDeliveryId, status, trackingUrl });
  } catch (err) {
    logger.error({ err, externalDeliveryId }, "Failed to apply DoorDash webhook event");
    res.status(500).json({ error: "Failed to process event" });
    return;
  }
  res.json({ received: true });
});

export default router;
