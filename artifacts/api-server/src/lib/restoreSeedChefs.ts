import { sql } from "drizzle-orm";
import { db, chefsTable, dishesTable } from "@workspace/db";
import { seedChefs } from "../seed-chefs";
import { logger } from "./logger";

/**
 * Self-heal for the built-in demo chef profiles.
 *
 * If the chefs table is empty while dishes still exist (dishes reference
 * chefs by id), the built-in chef profiles were lost — e.g. a production
 * schema migration recreated the table. Restore them so the app's dishes,
 * orders, and chef profile pages work again.
 *
 * Idempotent: does nothing when any chef row exists.
 */
export async function restoreSeedChefsIfMissing(): Promise<void> {
  const [{ chefCount }] = await db
    .select({ chefCount: sql<number>`count(*)::int` })
    .from(chefsTable);

  if (chefCount > 0) {
    return;
  }

  const [{ dishCount }] = await db
    .select({ dishCount: sql<number>`count(*)::int` })
    .from(dishesTable);

  if (dishCount === 0) {
    // Fresh, fully empty database — nothing to heal.
    return;
  }

  logger.warn(
    { dishCount },
    "Chefs table is empty but dishes exist — restoring built-in chef profiles",
  );

  await db.insert(chefsTable).values(seedChefs).onConflictDoNothing();

  // Explicit ids bypass the serial sequence — resync it so new chef
  // applications don't collide on the primary key.
  await db.execute(
    sql`SELECT setval(pg_get_serial_sequence('chefs', 'id'), (SELECT COALESCE(MAX(id), 1) FROM chefs))`,
  );

  logger.info(
    { restored: seedChefs.length },
    "Built-in chef profiles restored",
  );
}
