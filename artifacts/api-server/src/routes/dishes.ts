import { Router, type IRouter } from "express";
import { eq, and, ilike, sql } from "drizzle-orm";
import { db, dishesTable, chefsTable } from "@workspace/db";
import {
  ListDishesQueryParams,
  ListDishesResponse,
  CreateDishBody,
  GetDishParams,
  GetDishResponse,
  UpdateDishParams,
  UpdateDishBody,
  UpdateDishResponse,
  DeleteDishParams,
} from "@workspace/api-zod";
import { toDishResponse } from "../lib/marketplace";
import { requireChefAuth } from "../middleware/chef-auth";
import { ownsDishPhoto } from "../lib/dish-upload";

const router: IRouter = Router();

router.get("/dishes", async (req, res): Promise<void> => {
  const q = ListDishesQueryParams.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ error: q.error.message });
    return;
  }

  const filters = [
    eq(dishesTable.published, true),
    eq(chefsTable.status, "approved"),
  ];
  if (q.data.cuisine) {
    filters.push(ilike(dishesTable.cuisine, q.data.cuisine));
  }
  if (q.data.search) {
    filters.push(ilike(dishesTable.name, `%${q.data.search}%`));
  }

  const rows = await db
    .select()
    .from(dishesTable)
    .innerJoin(chefsTable, eq(dishesTable.chefId, chefsTable.id))
    .where(and(...filters))
    .orderBy(sql`${dishesTable.quantityAvailable} = 0`, dishesTable.id);

  res.json(
    ListDishesResponse.parse(
      rows.map((r) => toDishResponse(r.dishes, r.chefs)),
    ),
  );
});

router.post("/dishes", requireChefAuth, async (req, res): Promise<void> => {
  const parsed = CreateDishBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const authenticatedChefId = req.authenticatedChefId!;

  if (parsed.data.chefId !== authenticatedChefId) {
    res.status(403).json({ error: "Cannot create dishes for another chef" });
    return;
  }

  const [chef] = await db
    .select()
    .from(chefsTable)
    .where(eq(chefsTable.id, authenticatedChefId));
  if (!chef) {
    res.status(400).json({ error: "Chef not found" });
    return;
  }

  const d = parsed.data;
  if (!await ownsDishPhoto(d.image, authenticatedChefId)) {
    res.status(400).json({ error: "Finish uploading a photo for your own kitchen before saving." }); return;
  }
  const quantityTotal = d.quantityTotal ?? d.quantityAvailable;
  const [dish] = await db
    .insert(dishesTable)
    .values({
      chefId: authenticatedChefId,
      name: d.name,
      description: d.description ?? "",
      price: d.price,
      currency: d.currency ?? "INR",
      image: d.image ?? "",
      cuisine: d.cuisine,
      category: d.category ?? "Meals",
      spiceLevel: d.spiceLevel,
      allergens: d.allergens ?? [],
      dietaryLabels: d.dietaryLabels ?? [],
      isVegan: d.isVegan ?? false,
      quantityAvailable: d.quantityAvailable,
      quantityTotal,
      availabilityText: d.availabilityText ?? "",
      readyTime: d.readyTime ?? "",
      restaurantComparePct: d.restaurantComparePct ?? 0,
      published: d.published ?? true,
      ingredients: d.ingredients ?? null,
      portionSize: d.portionSize ?? null,
      preparationMinutes: d.preparationMinutes ?? null,
      calories: d.calories ?? null,
    })
    .returning();

  res.status(201).json(GetDishResponse.parse(toDishResponse(dish, chef)));
});

router.get("/dishes/:id", async (req, res): Promise<void> => {
  const params = GetDishParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select()
    .from(dishesTable)
    .innerJoin(chefsTable, eq(dishesTable.chefId, chefsTable.id))
    .where(
      and(
        eq(dishesTable.id, params.data.id),
        eq(dishesTable.published, true),
        eq(chefsTable.status, "approved"),
      ),
    );

  if (!row) {
    res.status(404).json({ error: "Dish not found" });
    return;
  }

  res.json(GetDishResponse.parse(toDishResponse(row.dishes, row.chefs)));
});

router.patch("/dishes/:id", requireChefAuth, async (req, res): Promise<void> => {
  const params = UpdateDishParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateDishBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const authenticatedChefId = req.authenticatedChefId!;

  const [existing] = await db
    .select()
    .from(dishesTable)
    .where(eq(dishesTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Dish not found" });
    return;
  }

  if (existing.chefId !== authenticatedChefId) {
    res.status(403).json({ error: "Cannot modify another chef's dish" });
    return;
  }

  const { repriceReview, ...changes } = parsed.data;
  if (!await ownsDishPhoto(changes.image, authenticatedChefId)) {
    res.status(400).json({ error: "Finish uploading a photo for your own kitchen before saving." }); return;
  }
  const currencyChanged = changes.currency !== undefined && changes.currency !== existing.currency;
  if (changes.price !== undefined && (!Number.isFinite(changes.price) || changes.price < 0 ||
      Math.abs(changes.price * 100 - Math.round(changes.price * 100)) > 0.000001)) {
    res.status(400).json({ error: "Price must be a non-negative amount with at most two decimal places" });
    return;
  }
  if (currencyChanged || repriceReview) {
    if (changes.currency !== "INR" || changes.price === undefined ||
        repriceReview?.confirmed !== true || repriceReview.originalCurrency !== "USD") {
      res.status(400).json({ error: "Review and confirm the previous price and final rupee price together" });
      return;
    }
    if (existing.currency !== "USD" || existing.price !== repriceReview.originalPrice) {
      res.status(409).json({ error: "This price has changed. Reopen the dish and review its latest price." });
      return;
    }
  }

  // Compare and update atomically so another editor cannot overwrite the reviewed price.
  // Only menu data is changed; order snapshots are never converted.
  const [dish] = await db
    .update(dishesTable)
    .set(changes)
    .where(and(
      eq(dishesTable.id, params.data.id),
      eq(dishesTable.chefId, authenticatedChefId),
      eq(dishesTable.currency, existing.currency),
      eq(dishesTable.price, existing.price),
    ))
    .returning();

  if (!dish) {
    res.status(409).json({ error: "This dish changed. Reopen it before saving." });
    return;
  }

  const [chef] = await db
    .select()
    .from(chefsTable)
    .where(eq(chefsTable.id, dish.chefId));

  res.json(UpdateDishResponse.parse(toDishResponse(dish, chef)));
});

router.delete("/dishes/:id", requireChefAuth, async (req, res): Promise<void> => {
  const params = DeleteDishParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const authenticatedChefId = req.authenticatedChefId!;

  const [existing] = await db
    .select()
    .from(dishesTable)
    .where(eq(dishesTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Dish not found" });
    return;
  }

  if (existing.chefId !== authenticatedChefId) {
    res.status(403).json({ error: "Cannot delete another chef's dish" });
    return;
  }

  await db.delete(dishesTable).where(eq(dishesTable.id, params.data.id));

  res.sendStatus(204);
});

export default router;
