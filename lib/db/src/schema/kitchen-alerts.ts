import { pgTable, serial, text, integer, boolean, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

/** "Notify me when this kitchen starts taking orders": one row per customer and kitchen. */
export const kitchenAlertsTable = pgTable("kitchen_alerts", {
  id: serial("id").primaryKey(),
  clerkUserId: text("clerk_user_id").notNull(),
  chefId: integer("chef_id").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  notifiedAt: timestamp("notified_at"),
}, (t) => [uniqueIndex("kitchen_alert_user_chef").on(t.clerkUserId, t.chefId)]);
