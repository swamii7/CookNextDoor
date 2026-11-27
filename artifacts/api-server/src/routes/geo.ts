import { Router, type IRouter } from "express";
import { db, areaWaitlistTable } from "@workspace/db";
import {
  SearchLocationsQueryParams,
  SearchLocationsResponse,
  JoinWaitlistBody,
  JoinWaitlistResponse,
} from "@workspace/api-zod";
import { geocodeSearch } from "../lib/geocode";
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
  } catch {
    res
      .status(502)
      .json({ error: "Location lookup is temporarily unavailable" });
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
