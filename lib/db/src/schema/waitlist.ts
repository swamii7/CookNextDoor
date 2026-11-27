import {
  pgTable,
  serial,
  text,
  doublePrecision,
  timestamp,
} from "drizzle-orm/pg-core";

export const areaWaitlistTable = pgTable("area_waitlist", {
  id: serial("id").primaryKey(),
  contact: text("contact").notNull(),
  area: text("area").notNull().default(""),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type AreaWaitlistEntry = typeof areaWaitlistTable.$inferSelect;
export type InsertAreaWaitlistEntry = typeof areaWaitlistTable.$inferInsert;
