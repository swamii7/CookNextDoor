import { and, eq } from "drizzle-orm";
import { db, dishUploadsTable } from "@workspace/db";

export const MAX_DISH_PHOTO_BYTES = 5 * 1024 * 1024;
export function matchesPhotoType(bytes: Buffer, type: string): boolean {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return type === "image/webp" && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
}

export async function ownsDishPhoto(image: string | undefined, chefId: number): Promise<boolean> {
  if (!image) return true;
  const path = image.replace(/^\/api\/storage/, "");
  if (!path.startsWith("/objects/")) return true; // Existing static/external menu images remain supported.
  const [photo] = await db.select({ chefId: dishUploadsTable.chefId }).from(dishUploadsTable)
    .where(and(eq(dishUploadsTable.objectPath, path), eq(dishUploadsTable.chefId, chefId), eq(dishUploadsTable.verified, true)));
  return !!photo;
}
