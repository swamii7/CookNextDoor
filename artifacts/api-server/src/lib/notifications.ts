import { db, notificationsTable, type InsertNotification } from "@workspace/db";
import { logger } from "./logger";

/**
 * Inserts a notification row. Never throws — notification failures must not
 * break the main request flow (order creation, status updates, etc.).
 */
export async function createNotification(
  values: InsertNotification,
): Promise<void> {
  try {
    await db.insert(notificationsTable).values(values);
  } catch (err) {
    logger.error({ err, type: values.type }, "Failed to create notification");
  }
}
