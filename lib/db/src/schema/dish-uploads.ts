import { pgTable, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const dishUploadsTable = pgTable("dish_uploads", {
  objectPath: text("object_path").primaryKey(),
  chefId: integer("chef_id").notNull(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull(),
  verified: boolean("verified").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
