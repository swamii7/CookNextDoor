import { sendDuePush } from "./pushSender";
import { db, notificationsTable, type InsertNotification } from "@workspace/db";
import { logger } from "./logger";

/**
 * Inserts a notification row. Never throws — notification failures must not
 * break the main request flow (order creation, status updates, etc.).
 */
export async function createNotification(
  values: Omit<InsertNotification, "pushStatus" | "pushAttempts" | "pushNextAttemptAt" | "pushAcceptedIds">,
): Promise<void> {
  try {
    const targeted = !values.broadcast && (!!values.recipientClerkUserId || values.recipientChefId != null);
    const [row] = await db.insert(notificationsTable).values({
      ...values, pushStatus: targeted ? "due" : "none",
    }).returning({ id: notificationsTable.id });
    if (targeted) void sendDuePush(row.id);
  } catch (err) {
    logger.error({ err, type: values.type }, "Failed to create notification");
  }
}
