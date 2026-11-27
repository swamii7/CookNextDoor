import { pgTable, serial, text, integer, jsonb, boolean, index, uniqueIndex } from "drizzle-orm/pg-core";

export type TiffinPlanData = {
  title: string; meal: "lunch" | "dinner"; description: string; pricePerMeal: number;
  days: number[]; pickupFrom: string; pickupTo: string; maxPlates: number; isVeg: boolean;
};
// Test-only meal plans: no payment is collected and no worker fulfils these.
export const tiffinPlans = pgTable("market_tiffin_plans", {
  id: serial("id").primaryKey(), chefId: integer("chef_id").notNull(),
  active: boolean("active").notNull().default(true),
  data: jsonb("data").$type<TiffinPlanData>().notNull(),
  createdAt: text("created_at").notNull(),
}, t => [index("tiffin_plans_chef").on(t.chefId)]);

export type TiffinSubscriptionData = {
  planTitle: string; meal: string; kitchenName: string; chefName: string; pickupArea: string;
  pickupFrom: string; pickupTo: string; pricePerMeal: number; plates: number;
  /** Every booked meal date (India calendar day). */
  dates: string[];
  /** Subset of dates removed by cancellation; never counted toward cooking. */
  cancelledDates: string[];
  total: number; customerName: string; phone: string; instructions: string;
  createdAt: string; cancelledAt?: string; isTest: true;
};
export const tiffinSubscriptions = pgTable("market_tiffin_subscriptions", {
  id: serial("id").primaryKey(), userId: text("user_id").notNull(),
  planId: integer("plan_id").notNull(), chefId: integer("chef_id").notNull(),
  requestKey: text("request_key").notNull(), requestHash: text("request_hash").notNull(),
  status: text("status").notNull(),
  firstDate: text("first_date").notNull(), lastDate: text("last_date").notNull(),
  data: jsonb("data").$type<TiffinSubscriptionData>().notNull(),
}, t => [
  uniqueIndex("tiffin_sub_idempotency").on(t.userId, t.requestKey),
  index("tiffin_sub_user").on(t.userId, t.id),
  index("tiffin_sub_plan_dates").on(t.planId, t.lastDate),
  index("tiffin_sub_chef_dates").on(t.chefId, t.lastDate),
]);
