import { Router } from "express";
import { randomUUID } from "node:crypto";
import { eq, and } from "drizzle-orm";
import { db, dishUploadsTable } from "@workspace/db";
import { RequestDishUploadUrlBody, CompleteDishUploadBody } from "@workspace/api-zod";
import { requireChefAuth } from "../middleware/chef-auth";
import { ObjectStorageService, ObjectNotFoundError } from "../lib/objectStorage";
import { matchesPhotoType, MAX_DISH_PHOTO_BYTES } from "../lib/dish-upload";

const router = Router();
const storage = new ObjectStorageService();

router.post("/storage/uploads/request-url", requireChefAuth, async (req, res) => {
  const parsed = RequestDishUploadUrlBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Choose a JPG, PNG or WebP photo up to 5 MB." }); return; }
  const uploadURL = await storage.getObjectEntityUploadURL();
  const objectPath = storage.normalizeObjectEntityPath(uploadURL);
  await db.insert(dishUploadsTable).values({
    objectPath, chefId: req.authenticatedChefId!, contentType: parsed.data.contentType, size: parsed.data.size,
  });
  res.json({ uploadURL, objectPath });
});

router.post("/storage/uploads/complete", requireChefAuth, async (req, res) => {
  const parsed = CompleteDishUploadBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "An upload path is required." }); return; }
  const [upload] = await db.select().from(dishUploadsTable).where(and(
    eq(dishUploadsTable.objectPath, parsed.data.objectPath), eq(dishUploadsTable.chefId, req.authenticatedChefId!),
  ));
  if (!upload) { res.status(404).json({ error: "Upload not found for your kitchen." }); return; }
  if (upload.verified) { res.json({ objectPath: upload.objectPath }); return; }
  try {
    const file = await storage.getObjectEntityFile(upload.objectPath);
    const [metadata] = await file.getMetadata();
    const uploadedVersion = file.bucket.file(file.name, { generation: metadata.generation });
    const size = Number(metadata.size);
    if (!size || size > MAX_DISH_PHOTO_BYTES || size !== upload.size || metadata.contentType !== upload.contentType) {
      res.status(400).json({ error: "Photo type or size does not match. Choose a JPG, PNG or WebP up to 5 MB." }); return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of uploadedVersion.createReadStream({ start: 0, end: 15 })) chunks.push(Buffer.from(chunk));
    if (!matchesPhotoType(Buffer.concat(chunks), upload.contentType)) {
      res.status(400).json({ error: "This file is not a supported image. Choose a JPG, PNG or WebP photo." }); return;
    }
    // Copy the exact validated generation to a new path without an upload URL.
    // A still-valid staging PUT cannot change a verified public image later.
    const finalPath = `/objects/dish-photos/${randomUUID()}`;
    const destination = file.bucket.file(file.name.replace(/uploads\/[^/]+$/, finalPath.slice("/objects/".length)));
    await uploadedVersion.copy(destination);
    await db.insert(dishUploadsTable).values({
      objectPath: finalPath, chefId: upload.chefId, size, contentType: upload.contentType, verified: true,
    });
    await db.delete(dishUploadsTable).where(eq(dishUploadsTable.objectPath, upload.objectPath));
    await file.delete({ ignoreNotFound: true }).catch(() => {});
    res.json({ objectPath: finalPath });
  } catch (err) {
    if (err instanceof ObjectNotFoundError) {
      res.status(400).json({ error: "Photo upload is not finished. Please retry." }); return;
    }
    throw err;
  }
});

router.get("/storage/objects/*path", async (req, res) => {
  const objectPath = req.path.slice("/storage".length);
  const [photo] = await db.select().from(dishUploadsTable).where(and(
    eq(dishUploadsTable.objectPath, objectPath), eq(dishUploadsTable.verified, true),
  ));
  if (!photo) { res.status(404).json({ error: "Photo not found" }); return; }
  try {
    const file = await storage.getObjectEntityFile(objectPath);
    res.setHeader("Content-Type", photo.contentType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=86400");
    file.createReadStream().on("error", () => {
      if (!res.headersSent) res.status(502).end(); else res.destroy();
    }).pipe(res);
  } catch (err) {
    if (err instanceof ObjectNotFoundError) { res.status(404).end(); return; }
    throw err;
  }
});

export default router;
