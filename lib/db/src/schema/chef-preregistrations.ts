import { boolean, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

/** Pre-launch interest from home chefs. One row per 10-digit Indian mobile number. */
export const chefPreregistrationsTable = pgTable("chef_preregistrations", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  mobile: text("mobile").notNull().unique(),
  email: text("email"),
  locality: text("locality").notNull(),
  pincode: text("pincode").notNull(),
  city: text("city").notNull(),
  foodType: text("food_type").notNull(),
  cuisines: text("cuisines").notNull(),
  age: integer("age").notNull(),
  sellsHomemadeFood: boolean("sells_homemade_food").notNull(),
  menuItems: text("menu_items").notNull(),
  /** below_100 | 100_150 | 150_200 | 200_300 | above_300 */
  priceRange: text("price_range").notNull(),
  /** 1_5 | 6_10 | 11_20 | 20_plus */
  dailyOrders: text("daily_orders").notNull(),
  /** Any of morning | afternoon | evening | night (at least one). */
  workingHours: text("working_hours").array().notNull(),
  /** yes | no | applied */
  fssaiStatus: text("fssai_status").notNull(),
  /** Self-declared by the chef and NOT verified. Set only when fssaiStatus = yes. */
  fssaiNumber: text("fssai_number"),
  /** pickup | self_delivery | both */
  deliveryPreference: text("delivery_preference").notNull(),
  soldOnlineBefore: boolean("sold_online_before").notNull(),
  /** Set only when soldOnlineBefore is true. */
  previousPlatform: text("previous_platform"),
  /** yes | interested | maybe */
  interest: text("interest").notNull(),
  onboardingCall: boolean("onboarding_call").notNull(),
  consent: boolean("consent").notNull(),
  sourceHost: text("source_host"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ChefPreregistrationRow = typeof chefPreregistrationsTable.$inferSelect;
export type InsertChefPreregistration = typeof chefPreregistrationsTable.$inferInsert;
