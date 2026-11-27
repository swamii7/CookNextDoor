import { pgTable, serial, text, doublePrecision, boolean, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const availabilityAlertsTable = pgTable("availability_alerts", {
  id: serial("id").primaryKey(),
  clerkUserId: text("clerk_user_id").notNull(),
  area: text("area").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  notifiedAt: timestamp("notified_at"),
}, (t) => [uniqueIndex("availability_alert_user_location").on(t.clerkUserId, t.lat, t.lng)]);
