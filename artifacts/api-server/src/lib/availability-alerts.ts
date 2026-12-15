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

export function startAvailabilityAlertSweep() {
  let running = false;
  const sweep = async () => {
    if (running) return;
    running = true;
    try { await deliverAvailabilityAlerts(); }
    catch (err) { logger.error({ err }, "Could not deliver nearby-chef alerts; will retry"); }
    finally { running = false; }
  };
  void sweep();
  setInterval(() => void sweep(), 60_000).unref();
}
