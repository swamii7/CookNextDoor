import { Router } from "express";
import { sql } from "drizzle-orm";
import { db, type TestItem } from "@workspace/db";
import { pagination } from "../lib/market-pagination";
import { MarketError } from "../lib/test-marketplace";

/**
 * Public, unauthenticated written reviews for one kitchen or one dish.
 * Only returns reviews that are safe to show anyone:
 *  - the order is a real order (isTest explicitly false) and completed;
 *  - not hidden by moderation and not awaiting a report decision;
 *  - has a written comment.
 * Never returns user IDs, order IDs, emails, phones or full surnames.
 */
export const publicReviewsRouter = Router();

/** "Priya Sharma" → "Priya S."; "Priya" → "Priya". Anything that looks like contact details → "Customer". */
export function publicReviewerName(fullName: string | null | undefined): string {
  const parts = String(fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Customer";
  const clean = (s: string) => s.replace(/[^\p{L}'-]/gu, "");
  const first = clean(parts[0]).slice(0, 30);
  if (!first || /[@\d]/.test(parts[0])) return "Customer";
  const last = parts.length > 1 ? clean(parts[parts.length - 1]) : "";
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

const positiveId = (value: unknown): number | undefined => {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !/^[1-9]\d{0,9}$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) > 2147483647)
    throw new MarketError(400, "Invalid kitchen or dish.");
  return Number(value);
};

type Row = { id: number; rating: number; comment: string; response: string | null; created_at: string; customer_name: string; items: TestItem[] | null };

publicReviewsRouter.get("/", async (req, res) => {
  const kitchenId = positiveId(req.query.kitchenId);
  const dishId = positiveId(req.query.dishId);
  if ((kitchenId === undefined) === (dishId === undefined)) throw new MarketError(400, "Choose one kitchen or one dish.");
  const { cursor, limit } = pagination(req);
  const scope = kitchenId !== undefined
    ? sql`r.chef_id = ${kitchenId}`
    : sql`o.data->'items' @> jsonb_build_array(jsonb_build_object('dishId', ${dishId}::int))`;
  const result = await db.execute(sql`
    select r.id, (r.data->>'rating')::int as rating, r.data->>'comment' as comment, r.data->>'response' as response,
           r.data->>'createdAt' as created_at, r.data->>'customerName' as customer_name, o.data->'items' as items
      from market_test_reviews r
      join market_test_orders o on o.id = r.order_id and o.chef_id = r.chef_id
     where ${scope}
       and r.id < ${cursor}
       and o.status = 'completed'
       and o.data->'isTest' = 'false'::jsonb
       and coalesce(r.data->'hidden', 'false'::jsonb) = 'false'::jsonb
       and coalesce(r.data->>'reportReason', '') = ''
       and length(btrim(coalesce(r.data->>'comment', ''))) > 0
       and (r.data->>'rating') ~ '^[1-5]$'
     order by r.id desc
     limit ${limit + 1}`);
  const rows = result.rows as Row[];
  const items = rows.slice(0, limit).map(r => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment.trim(),
    createdAt: r.created_at,
    reviewerName: publicReviewerName(r.customer_name),
    dishNames: [...new Set((r.items ?? []).map(i => String(i?.name ?? "").trim()).filter(Boolean))],
    reply: r.response?.trim() ? r.response.trim() : null,
  }));
  res.json({ items, nextCursor: rows.length > limit ? String(rows[limit - 1].id) : null });
});
