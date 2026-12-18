import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { logger } from "./logger";

/** Match the same 15 km radius and approximate chef coordinates used by discovery.
 * Claim and deliver in one SQL transaction; overlapping sweeps cannot send duplicates. */
export async function deliverAvailabilityAlerts(userId?: string) {
  return db.execute(sql`
    WITH matches AS (
      SELECT a.id, nearby.id AS chef_id, nearby.name AS chef_name
      FROM availability_alerts a
      CROSS JOIN LATERAL (
        SELECT c.id, c.name FROM chefs c
        WHERE c.status = 'approved' AND c.approx_lat IS NOT NULL AND c.approx_lng IS NOT NULL
          AND EXISTS (SELECT 1 FROM dishes d WHERE d.chef_id = c.id AND d.published = true AND d.quantity_available > 0)
          AND 6371 * acos(least(1.0, greatest(-1.0,
            sin(radians(a.lat)) * sin(radians(c.approx_lat)) +
            cos(radians(a.lat)) * cos(radians(c.approx_lat)) * cos(radians(c.approx_lng - a.lng))
          ))) <= 15
        ORDER BY c.id LIMIT 1
      ) nearby
      WHERE a.active = true ${userId ? sql`AND a.clerk_user_id = ${userId}` : sql``}
      ORDER BY a.id LIMIT 500 FOR UPDATE OF a SKIP LOCKED
    ), delivered AS (
      UPDATE availability_alerts a SET active = false, notified_at = now()
      FROM matches m WHERE a.id = m.id
      RETURNING a.clerk_user_id, a.area, m.chef_id, m.chef_name
    )
    INSERT INTO notifications (type, title, body, link, recipient_clerk_user_id, push_status)
    SELECT 'chef_available', 'A nearby chef has food available',
      chef_name || ' has food listed within 15 km of ' || area || '. View the menu for current availability.',
      '/chef/' || chef_id::text, clerk_user_id, 'due' FROM delivered
    RETURNING id
  `);
}

/** "Notify me when this kitchen opens": once the kitchen has saved pickup days and isn't paused (the same
 * rule as acceptsOrders() in the apps), send one notification and switch the alert off, in one statement. */
export async function deliverKitchenAlerts(userId?: string) {
  return db.execute(sql`
    WITH matches AS (
      SELECT a.id, c.id AS chef_id, c.name AS chef_name
      FROM kitchen_alerts a
      JOIN chefs c ON c.id = a.chef_id AND c.status = 'approved'
      JOIN kitchen_settings k ON k.chef_id = c.id
      WHERE a.active = true ${userId ? sql`AND a.clerk_user_id = ${userId}` : sql``}
        AND coalesce((k.data->>'paused')::boolean, false) = false
        AND jsonb_typeof(k.data->'openDays') = 'array' AND jsonb_array_length(k.data->'openDays') > 0
      ORDER BY a.id LIMIT 500 FOR UPDATE OF a SKIP LOCKED
    ), delivered AS (
      UPDATE kitchen_alerts a SET active = false, notified_at = now()
      FROM matches m WHERE a.id = m.id
      RETURNING a.clerk_user_id, m.chef_id, m.chef_name
    )
    INSERT INTO notifications (type, title, body, link, recipient_clerk_user_id, push_status)
    SELECT 'kitchen_open', chef_name || ' is taking orders',
      chef_name || ' has set pickup hours. Open the menu to place your order.',
      '/chef/' || chef_id::text, clerk_user_id, 'due' FROM delivered
    RETURNING id
  `);
}

export function startAvailabilityAlertSweep() {
  let running = false;
  const sweep = async () => {
    if (running) return;
    running = true;
    try { await deliverAvailabilityAlerts(); }
    catch (err) { logger.error({ err }, "Could not deliver nearby-chef alerts; will retry"); }
    try { await deliverKitchenAlerts(); }
    catch (err) { logger.error({ err }, "Could not deliver kitchen-open alerts; will retry"); }
    finally { running = false; }
  };
  void sweep();
  setInterval(() => void sweep(), 60_000).unref();
}
