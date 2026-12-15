import { check, index, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { createInsertSchema } from 'drizzle-zod';

export const pushTokensTable = pgTable('push_tokens', {
  id: serial('id').primaryKey(),
  clerkUserId: text('clerk_user_id').notNull(),
  app: text('app', { enum: ['chef', 'customer'] }).notNull().default('customer'),
  token: text('expo_token').unique().notNull(),
  platform: text('platform', { enum: ['android', 'ios'] }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).defaultNow().notNull(),
  disabledAt: timestamp('disabled_at', { withTimezone: true }),
}, t => [
  check('push_app', sql`${t.app} in ('chef', 'customer')`),
  check('push_platform', sql`${t.platform} in ('android', 'ios')`),
  index('active_push_owner').on(t.clerkUserId).where(sql`${t.disabledAt} is null`),
]);
export const insertPushTokenSchema = createInsertSchema(pushTokensTable).pick({ app: true, clerkUserId: true, token: true, platform: true });
export type PushTokenRow = typeof pushTokensTable.$inferSelect;
