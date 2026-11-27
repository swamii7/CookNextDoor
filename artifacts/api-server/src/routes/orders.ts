import { Router, type IRouter } from "express";
import { getAuth } from "../lib/test-auth";
import { and, eq, gte, inArray, ne, sql } from "drizzle-orm";
import {
  db,
  ordersTable,
  orderItemsTable,
  dishesTable,
  chefsTable,
} from "@workspace/db";
import {
  CreateOrderBody,
  GetOrderParams,
  GetOrderResponse,
  UpdateOrderStatusParams,
  UpdateOrderStatusBody,
  UpdateOrderStatusResponse,
  GetDeliveryQuoteBody,
  GetDeliveryQuoteResponse,
} from "@workspace/api-zod";
import {
  PLATFORM_FEE,
  DELIVERY_FEE,
  REWARDS_DISCOUNT,
  round2,
  toOrderResponse,
} from "../lib/marketplace";
import { getUncachableStripeClient } from "../lib/stripeClient";
import { settleOrderPayment } from "../lib/paymentSettlement";
import { assembleOrders } from "../lib/data";
import { requireChefAuth } from "../middleware/chef-auth";
import { computeOrderToken, verifyOrderToken } from "../lib/order-tokens";
import { createNotification } from "../lib/notifications";
import { createQuote, isDoorDashConfigured } from "../lib/doordash";
import {
  dispatchCourierIfNeeded,
  toDispatchPhone,
  DEFAULT_PICKUP_PHONE,
} from "../lib/courierDispatch";
import { logger } from "../lib/logger";

const router: IRouter = Router();

// India launch preview: never create USD charges or quote US courier services
// from the INR catalogue. Historic orders/refunds remain accessible.
router.post(["/orders", "/delivery/quote"], (_req, res) => {
  res.status(503).json({
    error: "Mumbai launch preview: ordering, payments and courier booking are not available yet.",
    code: "INDIA_LAUNCH_PREVIEW",
  });
});

class InsufficientStockError extends Error {
  constructor(public dishId: number) {
    super(`Insufficient stock for dish ${dishId}`);
    this.name = "InsufficientStockError";
  }
}

const ALLOWED_STATUSES = [
  "new",
  "cooking",
  "ready",
  "completed",
  "declined",
];

router.post("/delivery/quote", async (req, res): Promise<void> => {
  const parsed = GetDeliveryQuoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const dropoffAddress = parsed.data.dropoffAddress.trim();
  if (!dropoffAddress) {
    res.status(400).json({ error: "Delivery address is required" });
    return;
  }

  const [chef] = await db
    .select()
    .from(chefsTable)
    .where(eq(chefsTable.id, parsed.data.chefId));
  if (!chef) {
    res.status(400).json({ error: "Chef not found" });
    return;
  }

  if (!isDoorDashConfigured()) {
    // Courier service not configured yet — fall back to the flat fee.
    res.json(
      GetDeliveryQuoteResponse.parse({
        fee: DELIVERY_FEE,
        currency: "USD",
        durationMinutes: null,
      }),
    );
    return;
  }

  const quotePickupPhone = toDispatchPhone(chef.phone);
  if (quotePickupPhone.fellBack) {
    logger.warn(
      { chefId: chef.id },
      "Chef phone is not a valid E.164 number; using fallback pickup phone for quote",
    );
  }
  try {
    const quote = await createQuote({
      externalDeliveryId: `cnd-quote-${crypto.randomUUID()}`,
      pickupAddress: chef.address,
      pickupPhone: quotePickupPhone.phone,
      pickupBusinessName: chef.name,
      dropoffAddress,
      dropoffPhone: DEFAULT_PICKUP_PHONE,
    });
    res.json(
      GetDeliveryQuoteResponse.parse({
        fee: round2(quote.fee),
        currency: quote.currency,
        durationMinutes: quote.durationMinutes,
      }),
    );
  } catch (err) {
    logger.warn({ err }, "DoorDash quote failed");
    res.status(400).json({
      error:
        "Delivery isn't available to that address right now. Please check the address or choose pickup.",
    });
  }
});

router.post("/orders", async (req, res): Promise<void> => {
  const parsed = CreateOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const body = parsed.data;
  if (!body.items || body.items.length === 0) {
    res.status(400).json({ error: "Order must contain at least one item" });
    return;
  }

  if (!process.env.ORDER_SIGNING_SECRET) {
    res.status(503).json({ error: "Order processing is not configured" });
    return;
  }

  const [chef] = await db
    .select()
    .from(chefsTable)
    .where(eq(chefsTable.id, body.chefId));
  if (!chef) {
    res.status(400).json({ error: "Chef not found" });
    return;
  }

  const dishIds = body.items.map((i) => i.dishId);
  const dishes = await db
    .select()
    .from(dishesTable)
    .where(inArray(dishesTable.id, dishIds));
  const dishMap = new Map(dishes.map((d) => [d.id, d]));
  // New orders are INR-only. Historical foreign-currency dishes need
  // explicit chef repricing, never an implicit currency conversion at purchase.
  if (dishes.some((dish) => dish.currency !== "INR")) {
    res.status(400).json({ error: "These dishes need INR prices before ordering." });
    return;
  }

  for (const item of body.items) {
    const dish = dishMap.get(item.dishId);
    if (!dish) {
      res.status(400).json({ error: `Dish ${item.dishId} not found` });
      return;
    }
    if (dish.chefId !== body.chefId) {
      res.status(400).json({ error: "All items must be from the same chef" });
      return;
    }
    if (item.quantity < 1) {
      res.status(400).json({ error: "Quantity must be at least 1" });
      return;
    }
    if (dish.quantityAvailable < item.quantity) {
      res.status(409).json({
        error: `${dish.name} only has ${dish.quantityAvailable} left`,
      });
      return;
    }
  }

  const subtotal = round2(
    body.items.reduce((s, item) => {
      const dish = dishMap.get(item.dishId)!;
      return s + dish.price * item.quantity;
    }, 0),
  );
  const fulfillment = body.fulfillment === "delivery" ? "delivery" : "pickup";

  let deliveryFee = 0;
  const deliveryAddress = body.deliveryAddress?.trim() || null;
  const deliveryPhone = body.deliveryPhone?.trim() || null;
  if (fulfillment === "delivery") {
    if (!deliveryAddress || !deliveryPhone) {
      res.status(400).json({
        error: "Delivery orders need a delivery address and phone number",
      });
      return;
    }
    if (isDoorDashConfigured()) {
      // Quote server-side so the fee can't be spoofed by the client.
      const pickupPhone = toDispatchPhone(chef.phone);
      if (pickupPhone.fellBack) {
        logger.warn(
          { chefId: chef.id },
          "Chef phone is not a valid E.164 number; using fallback pickup phone for quote",
        );
      }
      const dropoffPhone = toDispatchPhone(deliveryPhone);
      if (dropoffPhone.fellBack) {
        logger.warn(
          { chefId: chef.id },
          "Customer delivery phone is not a valid E.164 number; using fallback dropoff phone for quote",
        );
      }
      try {
        const quote = await createQuote({
          externalDeliveryId: `cnd-quote-${crypto.randomUUID()}`,
          pickupAddress: chef.address,
          pickupPhone: pickupPhone.phone,
          pickupBusinessName: chef.name,
          dropoffAddress: deliveryAddress,
          dropoffPhone: dropoffPhone.phone,
        });
        deliveryFee = round2(quote.fee);
        // Never charge a different delivery fee than the customer was shown.
        if (
          body.expectedDeliveryFee != null &&
          Math.abs(deliveryFee - body.expectedDeliveryFee) > 0.01
        ) {
          res.status(409).json({
            error: `The delivery fee for this address changed to $${deliveryFee.toFixed(2)}. Please review the updated fee and try again.`,
          });
          return;
        }
      } catch (err) {
        logger.error({ err }, "DoorDash quote failed during order creation");
        res.status(400).json({
          error:
            "We couldn't arrange delivery to that address. Please check the address or choose pickup.",
        });
        return;
      }
    } else {
      deliveryFee = DELIVERY_FEE;
    }
  }

  const tip = round2(body.tip ?? 0);
  if (tip < 0) {
    res.status(400).json({ error: "Tip cannot be negative" });
    return;
  }
  const rewardsDiscount = body.applyRewards ? REWARDS_DISCOUNT : 0;
  const total = round2(
    subtotal + PLATFORM_FEE + deliveryFee + tip - rewardsDiscount,
  );

  let order: typeof ordersTable.$inferSelect;
  try {
    order = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(ordersTable)
        .values({
          chefId: body.chefId,
          clerkUserId: getAuth(req).userId ?? null,
          customerName: body.customerName ?? "Alex Rivera",
          status: "new",
          fulfillment,
          scheduledTime: body.scheduledTime ?? "",
          subtotal,
          platformFee: PLATFORM_FEE,
          chefCommissionPct: 0,
          currency: "INR",
          deliveryFee,
          tip,
          rewardsDiscount,
          total,
          allergyNote: body.allergyNote ?? null,
          pickupArea: chef.pickupArea,
          deliveryAddress,
          deliveryPhone,
          paymentStatus: "pending",
        })
        .returning();

      await tx.insert(orderItemsTable).values(
        body.items.map((item) => {
          const dish = dishMap.get(item.dishId)!;
          return {
            orderId: created.id,
            dishId: dish.id,
            name: dish.name,
            image: dish.image,
            quantity: item.quantity,
            unitPrice: dish.price,
            spiceLevel: dish.spiceLevel,
          };
        }),
      );

      for (const item of body.items) {
        const decremented = await tx
          .update(dishesTable)
          .set({
            quantityAvailable: sql`${dishesTable.quantityAvailable} - ${item.quantity}`,
          })
          .where(
            and(
              eq(dishesTable.id, item.dishId),
              gte(dishesTable.quantityAvailable, item.quantity),
            ),
          )
          .returning({ id: dishesTable.id });

        if (decremented.length === 0) {
          throw new InsufficientStockError(item.dishId);
        }
      }

      return created;
    });
  } catch (err) {
    if (err instanceof InsufficientStockError) {
      res.status(409).json({ error: "One or more items are out of stock" });
      return;
    }
    throw err;
  }

  let clientSecret: string | null = null;
  try {
    const stripe = await getUncachableStripeClient();
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(total * 100),
      currency: order.currency.toLowerCase(),
      automatic_payment_methods: { enabled: true },
      metadata: {
        orderId: String(order.id),
        chefId: String(chef.id),
      },
      description: `Cook Next Door order #${order.id} from ${chef.name}`,
    });

    const [updated] = await db
      .update(ordersTable)
      .set({ stripePaymentIntentId: paymentIntent.id })
      .where(eq(ordersTable.id, order.id))
      .returning();
    order = updated;
    clientSecret = paymentIntent.client_secret;
  } catch (err) {
    req.log.error({ err }, "Failed to create Stripe PaymentIntent");
    // Roll back: release held stock and remove the unpayable order.
    await db.transaction(async (tx) => {
      for (const item of body.items) {
        await tx
          .update(dishesTable)
          .set({
            quantityAvailable: sql`${dishesTable.quantityAvailable} + ${item.quantity}`,
          })
          .where(eq(dishesTable.id, item.dishId));
      }
      await tx
        .delete(orderItemsTable)
        .where(eq(orderItemsTable.orderId, order.id));
      await tx.delete(ordersTable).where(eq(ordersTable.id, order.id));
    });
    res.status(502).json({
      error: "Payment could not be initialized. Please try again.",
    });
    return;
  }

  const items = await db
    .select()
    .from(orderItemsTable)
    .where(eq(orderItemsTable.orderId, order.id));

  const orderData = GetOrderResponse.parse(toOrderResponse(order, chef, items));
  const accessToken = computeOrderToken(order.id);

  res.status(201).json({ ...orderData, accessToken, clientSecret });
});

router.post(
  "/orders/:id/confirm-payment",
  async (req, res): Promise<void> => {
    const params = GetOrderParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const orderId = params.data.id;

    const [order] = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.id, orderId));
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const authHeader = req.headers.authorization;
    const token =
      authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

    if (!token || !verifyOrderToken(orderId, token)) {
      res.status(401).json({ error: "Valid order access token required" });
      return;
    }

    if (order.paymentStatus !== "paid") {
      if (!order.stripePaymentIntentId) {
        res.status(402).json({ error: "No payment is associated with this order" });
        return;
      }

      const stripe = await getUncachableStripeClient();
      const paymentIntent = await stripe.paymentIntents.retrieve(
        order.stripePaymentIntentId,
      );

      const settled = await settleOrderPayment(paymentIntent);
      if (!settled) {
        res.status(402).json({
          error: `Payment not completed (status: ${paymentIntent.status})`,
        });
        return;
      }
      order.paymentStatus = "paid";
    }

    const [assembled] = await assembleOrders([order]);
    res.json(GetOrderResponse.parse(assembled));
  },
);

// Read-only historical purchases. New ordering/payment remains preview-blocked.
router.get("/orders", async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) { res.status(401).json({ error: "Sign in to view historical orders" }); return; }
  const rows = await db.select().from(ordersTable).where(eq(ordersTable.clerkUserId, userId));
  const assembled = await assembleOrders(rows);
  res.json(assembled.map(order => GetOrderResponse.parse(order)));
});

router.get("/orders/:id", async (req, res): Promise<void> => {
  const params = GetOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const orderId = params.data.id;

  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.id, orderId));
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  const authHeader = req.headers.authorization;
  const token =
    authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  const userId = getAuth(req).userId;
  const ownsOrder = !!userId && order.clerkUserId === userId;
  const tokenAllowed = (!userId || !order.clerkUserId || ownsOrder) && !!token && verifyOrderToken(orderId, token);
  if (!ownsOrder && !tokenAllowed) {
    res.status(401).json({ error: "Valid order access token required" });
    return;
  }

  // Courier status is kept current by DoorDash webhooks (POST /api/doordash/webhook).
  // Serve the stored DB state directly — no per-request DoorDash API call needed.
  const [assembled] = await assembleOrders([order]);
  res.json(GetOrderResponse.parse(assembled));
});

router.patch("/orders/:id/status", requireChefAuth, async (req, res): Promise<void> => {
  const params = UpdateOrderStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateOrderStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  if (!ALLOWED_STATUSES.includes(parsed.data.status)) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }

  const [existing] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  if (existing.chefId !== req.authenticatedChefId) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  // Delivery completion belongs to the courier webhook, never a manual chef action.
  if (existing.fulfillment === "delivery" && parsed.data.status === "completed") {
    res.status(409).json({ error: "Delivery orders are completed by the courier confirmation." });
    return;
  }

  // Declined is terminal — no further status changes allowed.
  if (existing.status === "declined" && parsed.data.status !== "declined") {
    res.status(409).json({ error: "Order was declined and can't be updated" });
    return;
  }

  let order: typeof ordersTable.$inferSelect;
  if (parsed.data.status === "declined") {
    // Single transaction with a guarded not-yet-declined update so two
    // concurrent declines can't both restock, and a crash can't decline
    // without restoring stock.
    const declined = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(ordersTable)
        .set({ status: "declined" })
        .where(
          and(
            eq(ordersTable.id, params.data.id),
            ne(ordersTable.status, "declined"),
          ),
        )
        .returning();
      if (!updated) return null;

      // Only restock if payment settlement still holds the reservation —
      // the abandoned-order sweep restores stock for expired orders itself.
      if (updated.paymentStatus !== "expired") {
        const items = await tx
          .select()
          .from(orderItemsTable)
          .where(eq(orderItemsTable.orderId, updated.id));
        for (const item of items) {
          if (item.dishId == null) continue;
          await tx
            .update(dishesTable)
            .set({
              quantityAvailable: sql`${dishesTable.quantityAvailable} + ${item.quantity}`,
            })
            .where(eq(dishesTable.id, item.dishId));
        }
      }
      return updated;
    });
    if (!declined) {
      // Someone else declined it concurrently; return the current state.
      const [current] = await db
        .select()
        .from(ordersTable)
        .where(eq(ordersTable.id, params.data.id));
      const [assembledCurrent] = await assembleOrders([current]);
      res.json(UpdateOrderStatusResponse.parse(assembledCurrent));
      return;
    }
    order = declined;
  } else {
    const [updated] = await db
      .update(ordersTable)
      .set({ status: parsed.data.status })
      .where(
        and(
          eq(ordersTable.id, params.data.id),
          ne(ordersTable.status, "declined"),
        ),
      )
      .returning();
    if (!updated) {
      res.status(409).json({ error: "Order was declined and can't be updated" });
      return;
    }
    order = updated;
  }

  // Dispatch a DoorDash courier when a paid delivery order becomes ready.
  // The helper uses an atomic DB claim, so concurrent calls are safe and
  // a failed dispatch never blocks the status change.
  if (order.status === "ready" && order.fulfillment === "delivery") {
    await dispatchCourierIfNeeded(order.id);
    const [refreshed] = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.id, order.id));
    if (refreshed) order = refreshed;
  }

  if (order.clerkUserId && order.status !== existing.status) {
    const [chef] = await db
      .select({ name: chefsTable.name })
      .from(chefsTable)
      .where(eq(chefsTable.id, order.chefId));
    const chefName = chef?.name ?? "Your chef";
    const fulfillmentLabel =
      order.fulfillment === "delivery" ? "delivery" : "pickup";
    const notificationByStatus: Record<
      string,
      { type: string; title: string; body: string } | undefined
    > = {
      cooking: {
        type: "order_cooking",
        title: "Your order is being cooked!",
        body: `${chefName} started cooking your order #${order.id}.`,
      },
      ready: {
        type: "order_ready",
        title:
          order.fulfillment === "delivery" && order.deliveryTrackingUrl
            ? "Your order is on its way!"
            : "Your food is ready!",
        body:
          order.fulfillment === "delivery" && order.deliveryTrackingUrl
            ? `${chefName} has order #${order.id} ready — a courier is on the way. Track it from your order page.`
            : `${chefName} has your order #${order.id} ready for ${fulfillmentLabel}.`,
      },
      completed: {
        type: "order_completed",
        title: "Order complete",
        body: `Your order #${order.id} from ${chefName} is complete. Enjoy your meal!`,
      },
      declined: {
        type: "order_declined",
        title: "Order declined",
        body: `${chefName} couldn't take your order #${order.id}. You won't be charged.`,
      },
    };
    const notification = notificationByStatus[order.status];
    if (notification) {
      await createNotification({
        ...notification,
        link: `/order/${order.id}`,
        recipientClerkUserId: order.clerkUserId,
      });
    }
  }

  const [assembled] = await assembleOrders([order]);
  res.json(UpdateOrderStatusResponse.parse(assembled));
});

export default router;
