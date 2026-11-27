import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  doublePrecision,
} from "drizzle-orm/pg-core";

export const dishesTable = pgTable("dishes", {
  id: serial("id").primaryKey(),
  chefId: integer("chef_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  price: doublePrecision("price").notNull(),
  image: text("image").notNull().default(""),
  cuisine: text("cuisine").notNull().default(""),
  category: text("category").notNull().default("Meals"),
  spiceLevel: text("spice_level").notNull().default("Mild"),
  currency: text("currency").notNull().default("USD"),
  allergens: text("allergens").array().notNull().default([]),
  dietaryLabels: text("dietary_labels").array().notNull().default([]),
  isVegan: boolean("is_vegan").notNull().default(false),
  quantityAvailable: integer("quantity_available").notNull().default(0),
  quantityTotal: integer("quantity_total").notNull().default(0),
  availabilityText: text("availability_text").notNull().default(""),
  readyTime: text("ready_time").notNull().default(""),
  restaurantComparePct: integer("restaurant_compare_pct").notNull().default(0),
  rating: doublePrecision("rating").notNull().default(0),
  ratingCount: integer("rating_count").notNull().default(0),
  published: boolean("published").notNull().default(true),
  ingredients: text("ingredients"),
  portionSize: text("portion_size"),
  preparationMinutes: integer("preparation_minutes"),
  calories: integer("calories"),
});

export type Dish = typeof dishesTable.$inferSelect;
export type InsertDish = typeof dishesTable.$inferInsert;
