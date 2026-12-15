import {
  pgTable, check, index, jsonb,
  serial,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";

import { sql } from "drizzle-orm";

export const notificationsTable = pgTable("notifications", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  link: text("link"),
  recipientChefId: integer("recipient_chef_id"),
  recipientClerkUserId: text("recipient_clerk_user_id"),
  broadcast: boolean("broadcast").notNull().default(false),
  actorClerkUserId: text("actor_clerk_user_id"),
  orderPush: jsonb('order_push').$type<{ orderId: number; title: string; body: string }>(),
  pushStatus: text('push_status', { enum: ['none', 'due', 'sending', 'sent', 'failed'] }).default('none').notNull(),
  pushAttempts: integer('push_attempts').default(0).notNull(),
  pushNextAttemptAt: timestamp('push_next_attempt_at', { withTimezone: true }),
  // Save accepted device IDs across partial batch retries, never the tokens themselves.
  pushAcceptedIds: integer('push_accepted_ids').array(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, t => [
  check('notification_push_status', sql`${t.pushStatus} in ('none','due','sending','sent','failed')`),
  index('push_work').on(t.pushStatus, t.pushNextAttemptAt).where(sql`${t.pushStatus} in ('due','sending')`),
]);

export const notificationStateTable = pgTable("notification_state", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  lastSeenAt: timestamp("last_seen_at").notNull().defaultNow(),
});

export type NotificationRow = typeof notificationsTable.$inferSelect;
export type InsertNotification = typeof notificationsTable.$inferInsert;
