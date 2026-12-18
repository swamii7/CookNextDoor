import { Router, type IRouter } from "express";
import { getAuth } from "../lib/test-auth";
import { createHash } from "node:crypto";
import { db, communityPostsTable, supportCases, type CommunityPostRow } from "@workspace/db";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import {
  CreateCommunityPostBody,
  ReportCommunityPostBody,
  UpdateCommunityPostStatusBody,
} from "@workspace/api-zod";
import { createNotification } from "../lib/notifications";
import { coarsenCommunityLocation } from "../lib/communityLocation";
import { communityTiming } from "../lib/communityTiming";

const router: IRouter = Router();

/** Stable, opaque poster ID so customers can block someone without seeing their account ID. */
export const posterIdOf = (clerkUserId: string) =>
  createHash("sha256").update(`community-poster:${clerkUserId}`).digest("base64url").slice(0, 22);

export function serializePost(row: CommunityPostRow, requesterId: string | null) {
  const publicLocation = coarsenCommunityLocation(row.lat, row.lng);

  return {
    id: row.id,
    posterName: row.posterName,
    title: row.title,
    description: row.description,
    allergens: row.allergens ?? [],
    servings: row.servings,
    area: row.area,
    pickupNote: row.pickupNote,
    lat: publicLocation.lat,
    lng: publicLocation.lng,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    readyAt: row.readyAt?.toISOString() ?? null,
    endsAt: row.endsAt?.toISOString() ?? null,
    isOwner: requesterId != null && row.clerkUserId === requesterId,
    posterId: posterIdOf(row.clerkUserId),
  };
}

router.get("/community", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  const rows = await db
    .select()
    .from(communityPostsTable)
    .where(and(
      eq(communityPostsTable.status, "available"),
      or(isNull(communityPostsTable.endsAt), gt(communityPostsTable.endsAt, new Date())),
    ))
    .orderBy(desc(communityPostsTable.createdAt));
  res.json(rows.map((row) => serializePost(row, userId ?? null)));
});

router.post("/community", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Please sign in to share food" });
    return;
  }

  const parsed = CreateCommunityPostBody.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ error: "Check your title, servings, allergens and pickup times." });
    return;
  }

  const body = parsed.data;
  let timing: ReturnType<typeof communityTiming>;
  try {
    timing = communityTiming(body);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Invalid pickup times" });
    return;
  }
  const publicLocation = coarsenCommunityLocation(body.lat, body.lng);
  const [row] = await db
    .insert(communityPostsTable)
    .values({
      clerkUserId: userId,
      posterName: body.posterName?.trim() || "A neighbor",
      title: body.title.trim(),
      description: body.description?.trim() ?? "",
      allergens: [...new Set((body.allergens ?? []).map(a => a.trim()).filter(Boolean))],
      servings: body.servings ?? 1,
      area: body.area?.trim() ?? "",
      pickupNote: body.pickupNote?.trim() ?? "",
      lat: publicLocation.lat,
      lng: publicLocation.lng,
      ...timing,
    })
    .returning();

  await createNotification({
    type: "community_post",
    title: "Free food on the Community Shelf",
    body: `${row.posterName} is sharing "${row.title}"${row.area ? ` in ${row.area}` : ""} — ${row.servings} serving${row.servings === 1 ? "" : "s"}. ${row.readyAt && row.readyAt.getTime() > Date.now() ? "Check the listing for its ready time." : "Ready for pickup."}`,
    link: "/community",
    broadcast: true,
    actorClerkUserId: userId,
  });

  res.status(201).json(serializePost(row, userId));
});

router.patch("/community/:id/status", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Please sign in" });
    return;
  }

  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(404).json({ error: "Post not found" });
    return;
  }

  const parsed = UpdateCommunityPostStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }

  const [existing] = await db
    .select()
    .from(communityPostsTable)
    .where(eq(communityPostsTable.id, id));

  if (!existing) {
    res.status(404).json({ error: "Post not found" });
    return;
  }

  if (existing.clerkUserId !== userId) {
    res.status(403).json({ error: "Only the person who posted this can update it" });
    return;
  }

  const [updated] = await db
    .update(communityPostsTable)
    .set({ status: parsed.data.status })
    .where(eq(communityPostsTable.id, id))
    .returning();

  res.json(serializePost(updated, userId));
});

// Reports go to the support inbox (admin) for review within 24 hours.
router.post("/community/:id/report", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Please sign in to report a post" });
    return;
  }
  const id = Number(req.params.id);
  const parsed = ReportCommunityPostBody.safeParse(req.body);
  if (!Number.isSafeInteger(id) || !parsed.success || !parsed.data.reason.trim()) {
    res.status(400).json({ error: "Tell us what's wrong with this post." });
    return;
  }
  const [post] = await db.select().from(communityPostsTable).where(eq(communityPostsTable.id, id));
  if (!post) {
    res.status(404).json({ error: "Post not found" });
    return;
  }
  const at = new Date().toISOString();
  await db.insert(supportCases).values({
    userId,
    subject: `Community post #${id} reported`,
    messages: [{ author: "Requester", message: `Reported "${post.title}" by ${post.posterName}: ${parsed.data.reason.trim()}`, at }],
    createdAt: at,
  });
  res.status(201).json({ ok: true });
});

export async function scrubStoredCommunityCoordinates(): Promise<number> {
  const rows = await db
    .select({
      id: communityPostsTable.id,
      lat: communityPostsTable.lat,
      lng: communityPostsTable.lng,
    })
    .from(communityPostsTable);

  let updatedCount = 0;
  for (const row of rows) {
    const publicLocation = coarsenCommunityLocation(row.lat, row.lng);
    if (publicLocation.lat === row.lat && publicLocation.lng === row.lng) {
      continue;
    }

    await db
      .update(communityPostsTable)
      .set(publicLocation)
      .where(eq(communityPostsTable.id, row.id));
    updatedCount += 1;
  }

  return updatedCount;
}

export default router;
