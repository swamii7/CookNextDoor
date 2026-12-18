import { Router, type IRouter } from "express";
import { and, eq, desc, sql } from "drizzle-orm";
import { db, chefsTable, dishesTable, ordersTable, orderItemsTable, testOrders } from "@workspace/db";
import {
  ListChefsResponse,
  GetChefParams,
  GetChefResponse,
  ListChefDishesParams,
  ListChefDishesResponse,
  ListChefOrdersParams,
  ListChefOrdersResponse,
  GetChefSummaryParams,
  GetChefSummaryResponse,
  GetChefEarningsParams,
  GetChefEarningsResponse,
  GetChefProfileParams,
  GetChefProfileResponse,
  UpdateChefProfileParams,
  UpdateChefProfileBody,
  UpdateChefProfileResponse,
} from "@workspace/api-zod";
import {
  toDishResponse,
  buildSummary,
  buildEarnings,
} from "../lib/marketplace";
import { assembleOrders } from "../lib/data";
import { requireChefAuth } from "../middleware/chef-auth";
import { approximateLocation } from "../lib/geocode";
import { normalizeIndiaPhone as normalizePhoneE164, INDIA_PHONE_ERROR as PHONE_ERROR_MESSAGE } from "../lib/indiaPhone";

const router: IRouter = Router();

function toChefProfile(chef: {
  id: number;
  name: string;
  tagline: string;
  bio: string;
  kitchenName: string;
  address: string;
  lat: number | null;
  lng: number | null;
  approxLat: number | null;
  approxLng: number | null;
  pickupArea: string;
  pickupInstructions: string;
  phone: string;
}) {
  return {
    chefId: chef.id,
    name: chef.name,
    tagline: chef.tagline,
    bio: chef.bio,
    kitchenName: chef.kitchenName,
    address: chef.address,
    lat: chef.lat,
    lng: chef.lng,
    approxLat: chef.approxLat,
    approxLng: chef.approxLng,
    pickupArea: chef.pickupArea,
    pickupInstructions: chef.pickupInstructions,
    phone: chef.phone,
  };
}

router.get("/chefs", async (_req, res): Promise<void> => {
  const chefs = await db
    .select()
    .from(chefsTable)
    .where(eq(chefsTable.status, "approved"))
    .orderBy(chefsTable.id);
  res.json(ListChefsResponse.parse(chefs));
});

router.get("/chefs/:id", async (req, res): Promise<void> => {
  const params = GetChefParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [chef] = await db
    .select()
    .from(chefsTable)
    .where(eq(chefsTable.id, params.data.id));
  if (!chef || chef.status !== "approved") {
    res.status(404).json({ error: "Chef not found" });
    return;
  }

  const dishes = await db
    .select()
    .from(dishesTable)
    .where(eq(dishesTable.chefId, chef.id))
    .orderBy(dishesTable.id);

  const published = dishes.filter((d) => d.published);
  res.json(
    GetChefResponse.parse({
      ...chef,
      dishes: published.map((d) => toDishResponse(d, chef)),
    }),
  );
});

router.get("/chefs/:id/dishes", requireChefAuth, async (req, res): Promise<void> => {
  const params = ListChefDishesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  if (params.data.id !== req.authenticatedChefId) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [chef] = await db
    .select()
    .from(chefsTable)
    .where(eq(chefsTable.id, params.data.id));
  if (!chef) {
    res.status(404).json({ error: "Chef not found" });
    return;
  }

  const dishes = await db
    .select()
    .from(dishesTable)
    .where(eq(dishesTable.chefId, chef.id))
    .orderBy(dishesTable.id);

  res.json(
    ListChefDishesResponse.parse(dishes.map((d) => toDishResponse(d, chef))),
  );
});

router.get("/chefs/:id/orders", requireChefAuth, async (req, res): Promise<void> => {
  const params = ListChefOrdersParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  if (params.data.id !== req.authenticatedChefId) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const rows = await db
    .select()
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.chefId, params.data.id),
        eq(ordersTable.paymentStatus, "paid"),
      ),
    )
    .orderBy(desc(ordersTable.placedAt));

  res.json(ListChefOrdersResponse.parse(await assembleOrders(rows)));
});

// The marketplace ledger is in INR. Use pickup dates, not the date an advance order was placed.
async function pickupSales(chefId: number) {
  const rows = await db.select({
    day: testOrders.serviceDate,
    subtotal: sql<number>`(${testOrders.data}->>'subtotal')::numeric`.mapWith(Number),
    portions: sql<number>`(select sum((i->>'quantity')::int) from jsonb_array_elements(${testOrders.data}->'items') i)`.mapWith(Number),
  }).from(testOrders).where(and(eq(testOrders.chefId, chefId), eq(testOrders.status, "completed"),
    sql`${testOrders.data}->'isTest' = 'false'::jsonb`));
  return rows.map(r => ({ ...r, placedAt: new Date(`${r.day}T00:00:00+05:30`),
    status: "completed", currency: "INR", chefCommissionPct: 0, tip: 0 }));
}

router.get("/chefs/:id/summary", requireChefAuth, async (req, res): Promise<void> => {
  const params = GetChefSummaryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  if (params.data.id !== req.authenticatedChefId) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [chef] = await db
    .select()
    .from(chefsTable)
    .where(eq(chefsTable.id, params.data.id));
  if (!chef) {
    res.status(404).json({ error: "Chef not found" });
    return;
  }

  const [dishes, orders, pickup] = await Promise.all([
    db.select().from(dishesTable).where(eq(dishesTable.chefId, chef.id)),
    db
      .select()
      .from(ordersTable)
      .where(
        and(
          eq(ordersTable.chefId, chef.id),
          eq(ordersTable.paymentStatus, "paid"),
        ),
      ),
    pickupSales(chef.id),
  ]);

  const [sold] = await db
    .select({ count: sql<number>`coalesce(sum(${orderItemsTable.quantity}), 0)`.mapWith(Number) })
    .from(orderItemsTable)
    .innerJoin(ordersTable, eq(orderItemsTable.orderId, ordersTable.id))
    .where(and(
      eq(ordersTable.chefId, chef.id),
      eq(ordersTable.paymentStatus, "paid"),
      eq(ordersTable.status, "completed"),
    ));
  res.json(GetChefSummaryResponse.parse(buildSummary(chef, dishes, orders, (sold?.count ?? 0) + pickup.reduce((sum, sale) => sum + sale.portions, 0), pickup)));
});

router.get("/chefs/:id/profile", requireChefAuth, async (req, res): Promise<void> => {
  const params = GetChefProfileParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  if (params.data.id !== req.authenticatedChefId) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [chef] = await db
    .select()
    .from(chefsTable)
    .where(eq(chefsTable.id, params.data.id));
  if (!chef) {
    res.status(404).json({ error: "Chef not found" });
    return;
  }

  res.json(GetChefProfileResponse.parse(toChefProfile(chef)));
});

router.patch("/chefs/:id/profile", requireChefAuth, async (req, res): Promise<void> => {
  const params = UpdateChefProfileParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  if (params.data.id !== req.authenticatedChefId) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const parsed = UpdateChefProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please provide a valid address and location" });
    return;
  }

  const { address, lat, lng, pickupArea, pickupInstructions, phone, kitchenName, name, tagline, bio } = parsed.data;
  if (name !== undefined && name.trim().length < 2) {
    res.status(400).json({ error: "Chef name must contain at least two characters." }); return;
  }

  let normalizedPhone: string | undefined;
  if (phone !== undefined) {
    const result = normalizePhoneE164(phone);
    if (result === null) {
      res.status(400).json({ error: PHONE_ERROR_MESSAGE });
      return;
    }
    normalizedPhone = result;
  }

  const { approxLat, approxLng } = approximateLocation(lat, lng, params.data.id);

  const [updated] = await db
    .update(chefsTable)
    .set({
      address: address.trim(),
      ...(name !== undefined ? { name: name.trim() } : {}),
      ...(tagline !== undefined ? { tagline: tagline.trim() } : {}),
      ...(bio !== undefined ? { bio: bio.trim() } : {}),
      ...(kitchenName !== undefined ? { kitchenName: kitchenName.trim() } : {}),
      lat,
      lng,
      approxLat,
      approxLng,
      ...(pickupArea !== undefined ? { pickupArea: pickupArea.trim() } : {}),
      ...(pickupInstructions !== undefined
        ? { pickupInstructions: pickupInstructions.trim() }
        : {}),
      ...(normalizedPhone !== undefined ? { phone: normalizedPhone } : {}),
    })
    .where(eq(chefsTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Chef not found" });
    return;
  }

  res.json(UpdateChefProfileResponse.parse(toChefProfile(updated)));
});

router.get("/chefs/:id/earnings", requireChefAuth, async (req, res): Promise<void> => {
  const params = GetChefEarningsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  if (params.data.id !== req.authenticatedChefId) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [chef] = await db
    .select()
    .from(chefsTable)
    .where(eq(chefsTable.id, params.data.id));
  if (!chef) {
    res.status(404).json({ error: "Chef not found" });
    return;
  }

  const orders = await db
    .select()
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.chefId, chef.id),
        eq(ordersTable.paymentStatus, "paid"),
      ),
    );

  res.json(GetChefEarningsResponse.parse(buildEarnings(chef, orders, await pickupSales(chef.id))));
});

export default router;
