import type { Request } from "express";
import { MarketError } from "./test-marketplace";

// IDs are cursors, never authorization: every caller must also constrain ownership.
export function pagination(req: Request) {
  const number = (value: unknown, fallback: number, max: number) => {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) > max)
      throw new MarketError(400, "Invalid page cursor or limit.");
    return Number(value);
  };
  return { cursor: number(req.query.cursor, 2147483647, 2147483647), limit: number(req.query.limit, 25, 50) };
}
export function page<T extends { id: number }, R>(rows: T[], limit: number, view: (row: T) => R) {
  return { items: rows.slice(0, limit).map(view), nextCursor: rows.length > limit ? String(rows[limit - 1].id) : null };
}
