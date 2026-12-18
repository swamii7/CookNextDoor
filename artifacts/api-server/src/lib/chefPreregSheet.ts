import { desc } from "drizzle-orm";
import { ReplitConnectors } from "@replit/connectors-sdk";
import { db, chefPreregistrationsTable } from "@workspace/db";
import { logger } from "./logger";
import { PREREG_TABLE_HEADER, preregTableRow } from "./chefPreregTable";

/**
 * Mirrors every chef pre-registration into a Google Sheet (newest first) so it can be shared
 * without admin access. The database stays the source of truth: each sync rewrites the whole
 * tab from the table, so a missed or failed sync is repaired by the next one.
 *
 * Enabled only when CHEF_PREREG_SHEET_ID is set (production only, so development test rows
 * never overwrite the real sheet). Uses the project's Google Sheets connection.
 */
const SHEET_TAB = "Registrations";
const SWEEP_MS = 5 * 60 * 1000;
const connectors = new ReplitConnectors();

let running: Promise<void> | null = null;
let again = false;

function sheetId(): string | null {
  return process.env["CHEF_PREREG_SHEET_ID"]?.trim() || null;
}

async function sheets(path: string, method: string, body?: unknown): Promise<void> {
  const res = await connectors.proxy("google-sheet", path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Google Sheets ${method} ${path.split("?")[0]} failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
}

async function syncOnce(id: string): Promise<void> {
  const rows = await db.select().from(chefPreregistrationsTable)
    .orderBy(desc(chefPreregistrationsTable.createdAt), desc(chefPreregistrationsTable.id));
  const values = [PREREG_TABLE_HEADER, ...rows.map(r => preregTableRow(r).map(v => v ?? ""))];
  const tab = encodeURIComponent(`'${SHEET_TAB}'`);
  // Write first, then clear anything below, so the sheet is never briefly empty.
  await sheets(`/v4/spreadsheets/${id}/values/${tab}!A1?valueInputOption=RAW`, "PUT", { values });
  await sheets(`/v4/spreadsheets/${id}/values/${tab}!A${values.length + 1}:ZZ:clear`, "POST", {});
  logger.info({ rows: rows.length }, "Chef registrations sheet synced");
}

/** Fire-and-forget. Coalesces bursts: at most one sync runs, plus one follow-up. Never throws. */
export function syncChefPreregSheet(): void {
  const id = sheetId();
  if (!id) return;
  if (running) { again = true; return; }
  running = (async () => {
    do {
      again = false;
      try { await syncOnce(id); } catch (err) { logger.error({ err }, "Chef registrations sheet sync failed"); }
    } while (again);
  })().finally(() => { running = null; });
}

/** Initial sync after startup plus a periodic repair sweep. */
export function startChefPreregSheetSync(): void {
  if (!sheetId()) return;
  syncChefPreregSheet();
  setInterval(syncChefPreregSheet, SWEEP_MS).unref();
}
