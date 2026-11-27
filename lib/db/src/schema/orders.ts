import {
  pgTable,
  serial,
  text,
  integer,
  doublePrecision,
  timestamp,
} from "drizzle-orm/pg-core";

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  chefId: integer("chef_id").notNull(),
  clerkUserId: text("clerk_user_id"),
  customerName: text("customer_name").notNull().default("Alex Rivera"),
  status: text("status").notNull().default("new"),
  fulfillment: text("fulfillment").notNull().default("pickup"),
  scheduledTime: text("scheduled_time").notNull().default(""),
  subtotal: doublePrecision("subtotal").notNull().default(0),
  platformFee: doublePrecision("platform_fee").notNull().default(0),
  // Null identifies legacy orders, whose original chef commission was 15%.
  chefCommissionPct: doublePrecision("chef_commission_pct"),
  deliveryFee: doublePrecision("delivery_fee").notNull().default(0),
  tip: doublePrecision("tip").notNull().default(0),
  rewardsDiscount: doublePrecision("rewards_discount").notNull().default(0),
  total: doublePrecision("total").notNull().default(0),
  allergyNote: text("allergy_note"),
  currency: text("currency").notNull().default("USD"),
  pickupArea: text("pickup_area"),
  deliveryAddress: text("delivery_address"),
  deliveryPhone: text("delivery_phone"),
  doordashDeliveryId: text("doordash_delivery_id"),
  deliveryTrackingUrl: text("delivery_tracking_url"),
  deliveryStatus: text("delivery_status"),
  paymentStatus: text("payment_status").notNull().default("paid"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  placedAt: timestamp("placed_at").notNull().defaultNow(),
});

export const orderItemsTable = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  dishId: integer("dish_id"),
  name: text("name").notNull(),
  image: text("image").notNull().default(""),
  quantity: integer("quantity").notNull().default(1),
  unitPrice: doublePrecision("unit_price").notNull().default(0),
  spiceLevel: text("spice_level"),
});

export type Order = typeof ordersTable.$inferSelect;
export type InsertOrder = typeof ordersTable.$inferInsert;
export type OrderItem = typeof orderItemsTable.$inferSelect;
export type InsertOrderItem = typeof orderItemsTable.$inferInsert;
