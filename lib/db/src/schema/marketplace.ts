import { pgTable, serial, text, integer, jsonb, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const marketProfiles = pgTable("market_profiles", {
  userId: text("user_id").primaryKey(), name: text("name").notNull(), phone: text("phone").notNull(),
  email: text("email"),
  // Welcome email outbox: null (never queued) -> due -> sending -> sent | failed.
  welcomeStatus: text("welcome_status").$type<"due" | "sending" | "sent" | "failed">(),
  welcomeAttempts: integer("welcome_attempts").notNull().default(0),
  welcomeNextAttemptAt: timestamp("welcome_next_attempt_at", { withTimezone: true }),
});
export const marketAddresses = pgTable("market_addresses", {
  id: serial("id").primaryKey(), userId: text("user_id").notNull(),
  data: jsonb("data").$type<{label: string; address: string; lat: number; lng: number}>().notNull(),
}, t => [index("market_addresses_user").on(t.userId)]);
export const marketFavorites = pgTable("market_favorites", {
  id: serial("id").primaryKey(), userId: text("user_id").notNull(), dishId: integer("dish_id").notNull(),
}, t => [uniqueIndex("market_favorites_user_dish").on(t.userId, t.dishId)]);
export type KitchenConfig = { paused: boolean; openDays: number[]; opensAt: string; closesAt: string; holidays: string[]; slotMinutes: number; slotCapacity: number; dailyLimit: number };
export const kitchenSettings = pgTable("kitchen_settings", {
  chefId: integer("chef_id").primaryKey(), data: jsonb("data").$type<KitchenConfig>().notNull(),
});
export type TestItem = {dishId: number; name: string; image: string; quantity: number; unitPrice: number};
export type TestEvent = {status: string; at: string; note: string};
export type TestOrderData = {
  paymentPreference?: "cash" | "upi";
  chefName: string; kitchenName: string; customerName: string; phone: string; scheduledAt: string;
  placedAt: string; items: TestItem[]; instructions: string; subtotal: number; platformFee: number;
  total: number; prepMinutes: number; events: TestEvent[]; pickupArea: string; pickupAddress: string;
  pickupLat: number | null; pickupLng: number | null; isTest: boolean;
};
// Intentionally separate from live orders: no payment/refund/courier worker reads these.
export const testOrders = pgTable("market_test_orders", {
  id: serial("id").primaryKey(), userId: text("user_id").notNull(), chefId: integer("chef_id").notNull(),
  requestKey: text("request_key").notNull(), requestHash: text("request_hash").notNull(),
  status: text("status").notNull(), serviceDate: text("service_date").notNull(),
  data: jsonb("data").$type<TestOrderData>().notNull(),
}, t => [
  uniqueIndex("test_order_idempotency").on(t.userId, t.requestKey),
  index("test_orders_chef_day").on(t.chefId, t.serviceDate),
  index("test_orders_customer").on(t.userId),
  index("test_orders_customer_page").on(t.userId,t.id),
  index("test_orders_chef_page").on(t.chefId,t.id),
  index("test_orders_customer_status_page").on(t.userId,t.status,t.id),
  index("test_orders_chef_status_page").on(t.chefId,t.status,t.id),
]);
export type CaseMessage = {author: string; message: string; at: string};
export const supportCases = pgTable("market_support_cases", {
  id: serial("id").primaryKey(), userId: text("user_id").notNull(), subject: text("subject").notNull(),
  orderId: integer("order_id"), status: text("status").notNull().default("open"),
  messages: jsonb("messages").$type<CaseMessage[]>().notNull(), createdAt: text("created_at").notNull(),
}, t => [index("support_case_user").on(t.userId), index("support_case_page").on(t.userId,t.id), index("support_status_page").on(t.status,t.id)]);
export const marketReviews = pgTable("market_test_reviews", {
  id: serial("id").primaryKey(), orderId: integer("order_id").notNull().unique(),
  userId: text("user_id").notNull(), chefId: integer("chef_id").notNull(),
  data: jsonb("data").$type<{customerName: string; rating: number; comment: string; response: string; hidden: boolean; reportReason: string; createdAt: string; audit: CaseMessage[]}>().notNull(),
}, t => [index("market_reviews_customer_page").on(t.userId,t.id), index("market_reviews_chef_page").on(t.chefId,t.id)]);
// One row per user and operation, rather than an ever-growing bucket log.
export const marketWriteLimits = pgTable("market_write_limits", {
  key: text("key").primaryKey(),
  minute: integer("minute").notNull(),
  minuteCount: integer("minute_count").notNull(),
  day: integer("day").notNull(),
  dayCount: integer("day_count").notNull(),
});
export const insertTestOrderSchema = createInsertSchema(testOrders).omit({id: true});
export type InsertTestOrder = typeof testOrders.$inferInsert;
