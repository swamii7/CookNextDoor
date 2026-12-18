import { sql, eq } from "drizzle-orm";
import {
  db, marketProfiles, marketAddresses, marketFavorites, supportCases, marketReviews, testOrders,
  tiffinSubscriptions, ordersTable, pushTokensTable, kitchenAlertsTable, availabilityAlertsTable,
  notificationsTable, notificationStateTable, communityPostsTable,
} from "@workspace/db";

export const DELETED_NAME = "Deleted customer";

/**
 * Removes a customer's personal data. Order records stay for the kitchen's books, with the
 * customer's name and phone removed; their status is not touched. Safe to run twice.
 */
export async function deleteCustomerData(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(marketProfiles).where(eq(marketProfiles.userId, userId));
    await tx.delete(marketAddresses).where(eq(marketAddresses.userId, userId));
    await tx.delete(marketFavorites).where(eq(marketFavorites.userId, userId));
    await tx.delete(supportCases).where(eq(supportCases.userId, userId));
    await tx.delete(marketReviews).where(eq(marketReviews.userId, userId));
    await tx.delete(pushTokensTable).where(eq(pushTokensTable.clerkUserId, userId));
    await tx.delete(kitchenAlertsTable).where(eq(kitchenAlertsTable.clerkUserId, userId));
    await tx.delete(availabilityAlertsTable).where(eq(availabilityAlertsTable.clerkUserId, userId));
    await tx.delete(notificationStateTable).where(eq(notificationStateTable.clerkUserId, userId));
    await tx.delete(notificationsTable).where(eq(notificationsTable.recipientClerkUserId, userId));
    await tx.delete(communityPostsTable).where(eq(communityPostsTable.clerkUserId, userId));
    await tx.update(testOrders)
      .set({ data: sql`${testOrders.data} || ${JSON.stringify({ customerName: DELETED_NAME, phone: "" })}::jsonb` })
      .where(eq(testOrders.userId, userId));
    await tx.update(tiffinSubscriptions)
      .set({ data: sql`${tiffinSubscriptions.data} || ${JSON.stringify({ customerName: DELETED_NAME, phone: "" })}::jsonb` })
      .where(eq(tiffinSubscriptions.userId, userId));
    await tx.update(ordersTable)
      .set({ customerName: DELETED_NAME, deliveryPhone: null, deliveryAddress: null })
      .where(eq(ordersTable.clerkUserId, userId));
  });
}
