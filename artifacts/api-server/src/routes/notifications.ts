import { Router, type IRouter } from "express";
import { getAuth } from "../lib/test-auth";
import { deliverAvailabilityAlerts } from "../lib/availability-alerts";
import { and, desc, eq, gt, ne, or, sql } from "drizzle-orm";
import {
  db,
  chefsTable,
  notificationsTable,
  notificationStateTable,
} from "@workspace/db";

const router: IRouter = Router();

router.get("/notifications", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Sign in to see notifications" });
    return;
  }

  // Catch up when an autoscaled server wakes after being idle.
  await deliverAvailabilityAlerts(userId);
  const [chef] = await db
    .select({ id: chefsTable.id })
    .from(chefsTable)
    .where(eq(chefsTable.clerkUserId, userId));

  const visibility = or(
    eq(notificationsTable.recipientClerkUserId, userId),
    and(
      eq(notificationsTable.broadcast, true),
      or(
        sql`${notificationsTable.actorClerkUserId} IS NULL`,
        ne(notificationsTable.actorClerkUserId, userId),
      ),
    ),
    ...(chef ? [eq(notificationsTable.recipientChefId, chef.id)] : []),
  );

  const [state] = await db
    .select()
    .from(notificationStateTable)
    .where(eq(notificationStateTable.clerkUserId, userId));
  const lastSeenAt = state?.lastSeenAt ?? null;

  const rows = await db
    .select()
    .from(notificationsTable)
    .where(visibility)
    .orderBy(desc(notificationsTable.createdAt), desc(notificationsTable.id))
    .limit(50);

  const [{ count: unreadCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notificationsTable)
    .where(
      lastSeenAt
        ? and(visibility, gt(notificationsTable.createdAt, lastSeenAt))
        : visibility,
    );

  res.json({
    notifications: rows.map((row) => ({
      id: row.id,
      type: row.type,
      title: row.title,
      body: row.body,
      link: row.link,
      unread: lastSeenAt ? row.createdAt > lastSeenAt : true,
      createdAt: row.createdAt.toISOString(),
    })),
    unreadCount,
  });
});

router.post("/notifications/mark-read", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }

  await db
    .insert(notificationStateTable)
    .values({ clerkUserId: userId, lastSeenAt: new Date() })
    .onConflictDoUpdate({
      target: notificationStateTable.clerkUserId,
      set: { lastSeenAt: new Date() },
    });

  res.json({ ok: true });
});

export default router;
