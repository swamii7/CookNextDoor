import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";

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
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const notificationStateTable = pgTable("notification_state", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  lastSeenAt: timestamp("last_seen_at").notNull().defaultNow(),
});

export type NotificationRow = typeof notificationsTable.$inferSelect;
export type InsertNotification = typeof notificationsTable.$inferInsert;
