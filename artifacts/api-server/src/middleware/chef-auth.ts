import { Request, Response, NextFunction } from "express";
import { getAuth } from "../lib/test-auth";
import { eq } from "drizzle-orm";
import { db, chefsTable } from "@workspace/db";

declare global {
  namespace Express {
    interface Request {
      authenticatedChefId?: number;
    }
  }
}

export async function requireChefAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const [chef] = await db
    .select({ id: chefsTable.id, status: chefsTable.status })
    .from(chefsTable)
    .where(eq(chefsTable.clerkUserId, userId));

  if (!chef) {
    res.status(403).json({ error: "No chef profile for this account" });
    return;
  }

  if (chef.status !== "approved") {
    res.status(403).json({ error: "Chef application not approved" });
    return;
  }

  req.authenticatedChefId = chef.id;
  next();
}
