import { createHash } from "node:crypto";
import { db, marketWriteLimits } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { MarketError } from "./test-marketplace";
import { logger } from "./logger";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export class MarketLimitError extends MarketError {
  constructor(public retryAfter: number) {
    super(429, `Too many requests. Please try again in ${retryAfter} seconds.`);
  }
}
const policies = { attempts: [120, 6000], order: [6, 50], support: [5, 20], supportReply: [15, 150], review: [10, 50], reviewWrite: [15, 150], orderUpdate: [60, 1000] } as const;
export async function consumeWriteLimit(tx: Transaction, user: string, action: keyof typeof policies) {
  const actor = createHash("sha256").update(user).digest("hex");
  const key = `${action}:${actor}`;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`market-limit:${key}`}))`);
  // Database time keeps limits consistent between workers with different clocks.
  const time = await tx.execute(sql`select extract(epoch from clock_timestamp())::bigint as seconds`);
  const now = Number(time.rows[0].seconds), minute = Math.floor(now / 60), day = Math.floor(now / 86400);
  const [prior] = await tx.select().from(marketWriteLimits).where(eq(marketWriteLimits.key,key));
  const minuteCount = prior?.minute === minute ? prior.minuteCount : 0;
  const dayCount = prior?.day === day ? prior.dayCount : 0;
  const [burst, daily] = policies[action];
  if (minuteCount >= burst || dayCount >= daily) {
    const retryAfter = dayCount >= daily ? 86400 - now % 86400 : 60 - now % 60;
    logger.warn({ event: "market_write_limited", action, actor, retryAfter, window: dayCount >= daily ? "day" : "minute" }, "Marketplace write quota reached");
    throw new MarketLimitError(retryAfter);
  }
  const values = { key, minute, minuteCount: minuteCount + 1, day, dayCount: dayCount + 1 };
  await tx.insert(marketWriteLimits).values(values).onConflictDoUpdate({target:marketWriteLimits.key,set:values});
}
