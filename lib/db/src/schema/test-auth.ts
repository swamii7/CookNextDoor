import { pgTable, text, timestamp, integer, index } from "drizzle-orm/pg-core";
export const testAuthAccounts = pgTable("test_auth_accounts", {
  userId: text("user_id").primaryKey(),
  loginId: text("login_id").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  passwordHash: text("password_hash").notNull(),
});
export const testAuthSessions = pgTable("test_auth_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: text("user_id").notNull().references(() => testAuthAccounts.userId, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, t => [index("test_auth_session_expiry").on(t.expiresAt)]);
export const testAuthAttempts = pgTable("test_auth_attempts", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull(),
  resetsAt: timestamp("resets_at", { withTimezone: true }).notNull(),
});
