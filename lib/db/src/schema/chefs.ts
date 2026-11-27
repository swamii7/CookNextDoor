import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  doublePrecision,
} from "drizzle-orm/pg-core";

export const chefsTable = pgTable("chefs", {
  id: serial("id").primaryKey(),
  clerkUserId: text("clerk_user_id").unique(),
  status: text("status").notNull().default("approved"),
  name: text("name").notNull(),
  kitchenName: text("kitchen_name").notNull().default(""),
  tagline: text("tagline").notNull().default(""),
  bio: text("bio").notNull().default(""),
  avatarImage: text("avatar_image").notNull().default(""),
  coverImage: text("cover_image").notNull().default(""),
  rating: doublePrecision("rating").notNull().default(0),
  ratingCount: integer("rating_count").notNull().default(0),
  verified: boolean("verified").notNull().default(false),
  fssaiLicenseNumber: text("fssai_license_number").notNull().default(""),
  fssaiValidUntil: text("fssai_valid_until").notNull().default(""),
  fssaiVerified: boolean("fssai_verified").notNull().default(false),
  mealsSold: integer("meals_sold").notNull().default(0),
  yearsCooking: integer("years_cooking").notNull().default(0),
  avgPrepMinutes: integer("avg_prep_minutes").notNull().default(30),
  pickupArea: text("pickup_area").notNull().default(""),
  address: text("address").notNull().default(""),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  approxLat: doublePrecision("approx_lat"),
  approxLng: doublePrecision("approx_lng"),
  pickupInstructions: text("pickup_instructions").notNull().default(""),
  phone: text("phone").notNull().default(""),
  contactEmail: text("contact_email").notNull().default(""),
  kitchenVerified: boolean("kitchen_verified").notNull().default(false),
  idVerified: boolean("id_verified").notNull().default(false),
  foodHandlerCertified: boolean("food_handler_certified")
    .notNull()
    .default(false),
});

export type Chef = typeof chefsTable.$inferSelect;
export type InsertChef = typeof chefsTable.$inferInsert;
