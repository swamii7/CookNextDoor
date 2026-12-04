import { pgTable, text, bigint, integer, jsonb, primaryKey } from "drizzle-orm/pg-core";

// Counters are locked within the originating transaction, per recipient rather
// than globally. A committed cursor cannot skip another uncommitted event.
export const orderEventHeads = pgTable("market_order_event_heads", {
  actor: text("actor").primaryKey(),
  seq: bigint("seq", { mode: "number" }).notNull(),
});
export const orderEvents = pgTable("market_order_events", {
  actor: text("actor").notNull(),
  seq: bigint("seq", { mode: "number" }).notNull(),
  kind: text("kind").notNull(),
  orderId: integer("order_id"),
}, (table) => [primaryKey({ columns: [table.actor, table.seq] })]);
export const chefDeliverySettings = pgTable("chef_delivery_settings", {
  chefId: integer("chef_id").primaryKey(),
  types: jsonb("types").$type<("handout" | "partner_pickup")[]>().notNull(),
  revision: integer("revision").notNull(),
});
