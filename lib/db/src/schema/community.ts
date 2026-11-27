import {
  pgTable,
  serial,
  text,
  integer,
  doublePrecision,
  timestamp,
} from "drizzle-orm/pg-core";

export const communityPostsTable = pgTable("community_posts", {
  id: serial("id").primaryKey(),
  clerkUserId: text("clerk_user_id").notNull(),
  posterName: text("poster_name").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  allergens: text("allergens").array().notNull().default([]),
  servings: integer("servings").notNull().default(1),
  area: text("area").notNull().default(""),
  pickupNote: text("pickup_note").notNull().default(""),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  status: text("status").notNull().default("available"),
  readyAt: timestamp("ready_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type CommunityPostRow = typeof communityPostsTable.$inferSelect;
export type InsertCommunityPost = typeof communityPostsTable.$inferInsert;
