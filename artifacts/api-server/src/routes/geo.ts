import { logger } from "../lib/logger";
import { Router, type IRouter } from "express";
import { db, areaWaitlistTable } from "@workspace/db";
import {
  SearchLocationsQueryParams,
  SearchLocationsResponse,
  ReverseGeocodeQueryParams,
  ReverseGeocodeResponse,
  JoinWaitlistBody,
  JoinWaitlistResponse,
} from "@workspace/api-zod";
import { geocodeReverse, geocodeSearch } from "../lib/geocode";
import { normalizeWaitlistContact } from "../lib/waitlist-contact";
import { and, eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/geo/search", async (req, res): Promise<void> => {
  const parsed = SearchLocationsQueryParams.safeParse(req.query);
  if (!parsed.success || !parsed.data.q.trim()) {
    res.status(400).json({ error: "A search query is required" });
    return;
  }

  try {
    const results = await geocodeSearch(parsed.data.q);
    res.json(SearchLocationsResponse.parse(results));
  } catch (error) {
    logger.warn({ message: error instanceof Error ? error.message : String(error) }, "Nominatim search failed");
    res
      .status(502)
      .json({ error: "Location lookup is temporarily unavailable" });
  }
});

router.get("/geo/reverse", async (req, res): Promise<void> => {
  const parsed = ReverseGeocodeQueryParams.safeParse(req.query);
  if (!parsed.success || Math.abs(parsed.data.lat) > 90 || Math.abs(parsed.data.lng) > 180) {
    res.status(400).json({ error: "Valid lat and lng are required" });
    return;
  }
  try {
    const result = await geocodeReverse(parsed.data.lat, parsed.data.lng);
    if (!result) { res.status(404).json({ error: "No named area found here" }); return; }
    res.json(ReverseGeocodeResponse.parse(result));
  } catch (error) {
    logger.warn({ message: error instanceof Error ? error.message : String(error) }, "Nominatim reverse failed");
    res.status(502).json({ error: "Location lookup is temporarily unavailable" });
  }
});

router.post("/waitlist", async (req, res): Promise<void> => {
  const parsed = JoinWaitlistBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please provide a valid email or phone" });
    return;
  }

  const contact = normalizeWaitlistContact(parsed.data.contact);
  if (!contact) {
    res.status(400).json({ error: "Enter a valid email address or mobile number." });
    return;
  }
  const area = parsed.data.area?.trim() ?? "";
  const existing = await db.select({ id: areaWaitlistTable.id }).from(areaWaitlistTable)
    .where(and(eq(areaWaitlistTable.contact, contact), eq(areaWaitlistTable.area, area))).limit(1);
  if (existing.length) {
    res.json(JoinWaitlistResponse.parse({ success: true }));
    return;
  }
  await db.insert(areaWaitlistTable).values({
    contact,
    area,
    lat: parsed.data.lat ?? null,
    lng: parsed.data.lng ?? null,
  });

  res.status(201).json(JoinWaitlistResponse.parse({ success: true }));
});

export default router;
