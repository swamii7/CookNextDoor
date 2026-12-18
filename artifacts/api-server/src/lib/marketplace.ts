import type { Chef, Dish, Order, OrderItem } from "@workspace/db";
import { isFssaiLicensed } from "./fssai";

export const PLATFORM_FEE = 0;
export const DELIVERY_FEE = 2.5;
export const REWARDS_DISCOUNT = 2.0;
export const PLATFORM_FEE_PCT = 0;

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function toDishResponse(d: Dish, c: Chef) {
  return {
    id: d.id,
    chefId: d.chefId,
    chefName: c.name,
    chefKitchenName: c.kitchenName,
    chefAvatar: c.avatarImage,
    chefVerified: c.verified,
    chefFssaiLicensed: isFssaiLicensed(c),
    chefPickupArea: c.pickupArea,
    chefApproxLat: c.approxLat,
    chefApproxLng: c.approxLng,
    name: d.name,
    description: d.description,
    price: d.price,
    currency: d.currency,
    image: d.image,
    cuisine: d.cuisine,
    category: d.category,
    spiceLevel: d.spiceLevel,
    allergens: d.allergens,
    dietaryLabels: d.dietaryLabels,
    isVegan: d.isVegan,
    quantityAvailable: d.quantityAvailable,
    quantityTotal: d.quantityTotal,
    availabilityText: d.availabilityText,
    readyTime: d.readyTime,
    restaurantComparePct: d.restaurantComparePct,
    rating: d.rating,
    ratingCount: d.ratingCount,
    published: d.published,
    ingredients: d.ingredients,
    portionSize: d.portionSize,
    preparationMinutes: d.preparationMinutes,
    calories: d.calories,
  };
}

const PICKUP_REVEALED_STATUSES = ["cooking", "ready", "completed"];

export function toOrderResponse(o: Order, c: Chef, items: OrderItem[]) {
  const revealed = PICKUP_REVEALED_STATUSES.includes(o.status);
  return {
    pickupAddress: revealed ? c.address || null : null,
    pickupInstructions: revealed ? c.pickupInstructions || null : null,
    pickupLat: revealed ? c.lat : null,
    pickupLng: revealed ? c.lng : null,
    id: o.id,
    chefId: o.chefId,
    chefName: c.name,
    chefAvatar: c.avatarImage,
    customerName: o.customerName,
    status: o.status,
    fulfillment: o.fulfillment,
    scheduledTime: o.scheduledTime,
    subtotal: round2(o.subtotal),
    platformFee: round2(o.platformFee),
    deliveryFee: round2(o.deliveryFee),
    tip: round2(o.tip),
    rewardsDiscount: round2(o.rewardsDiscount),
    total: round2(o.total),
    currency: o.currency,
    placedAt: o.placedAt.toISOString(),
    allergyNote: o.allergyNote,
    pickupArea: o.pickupArea,
    paymentStatus: o.paymentStatus,
    deliveryAddress: o.deliveryAddress,
    deliveryTrackingUrl: o.deliveryTrackingUrl,
    deliveryStatus: o.deliveryStatus,
    items: items.map((it) => ({
      id: it.id,
      dishId: it.dishId,
      name: it.name,
      image: it.image,
      quantity: it.quantity,
      unitPrice: round2(it.unitPrice),
      spiceLevel: it.spiceLevel,
    })),
  };
}

type Sale = Pick<Order, "status" | "placedAt" | "subtotal" | "chefCommissionPct" | "tip" | "currency">;
export function chefNet(o: Sale): number {
  if (["declined", "cancelled"].includes(o.status)) return 0;
  return round2(o.subtotal * (1 - (o.chefCommissionPct ?? 15) / 100) + o.tip);
}

function startOfDay(d: Date): Date {
  const day = new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  return new Date(`${day}T00:00:00+05:30`);
}

export function weeklyBuckets(orders: Sale[]): { day: string; val: number }[] {
  const now = new Date();
  const buckets: { day: string; val: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const start = startOfDay(now);
    start.setDate(start.getDate() - i);
    const end = new Date(start);
    end.setDate(start.getDate() + 1);
    const label = start.toLocaleDateString("en-US", { weekday: "short", timeZone: "Asia/Kolkata" });
    const val = round2(
      orders
        .filter(
          (o) =>
            o.status === "completed" &&
            o.placedAt >= start &&
            o.placedAt < end,
        )
        .reduce((s, o) => s + chefNet(o), 0),
    );
    buckets.push({ day: label, val });
  }
  return buckets;
}

export function monthlyBuckets(
  orders: Sale[],
): { day: string; val: number }[] {
  const now = new Date();
  const buckets: { day: string; val: number }[] = [];
  for (let w = 3; w >= 0; w--) {
    const end = startOfDay(now);
    end.setDate(end.getDate() - w * 7);
    end.setDate(end.getDate() + 1);
    const start = new Date(end);
    start.setDate(end.getDate() - 7);
    const val = round2(
      orders
        .filter(
          (o) =>
            o.status === "completed" &&
            o.placedAt >= start &&
            o.placedAt < end,
        )
        .reduce((s, o) => s + chefNet(o), 0),
    );
    buckets.push({ day: `Wk ${4 - w}`, val });
  }
  return buckets;
}

function nextFriday(): Date {
  const d = startOfDay(new Date());
  const day = d.getDay();
  const delta = (5 - day + 7) % 7 || 7;
  d.setDate(d.getDate() + delta);
  return d;
}

export function nextPayoutLabel(): string {
  return nextFriday().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function recentPayouts(
  orders: Order[],
): { date: string; amount: number; status: string }[] {
  const completed = orders.filter((o) => o.status === "completed");
  const byWeek = new Map<number, { end: Date; amount: number }>();
  const now = startOfDay(new Date());
  for (const o of completed) {
    const diffDays = Math.floor(
      (now.getTime() - startOfDay(o.placedAt).getTime()) / 86_400_000,
    );
    const weekIdx = Math.floor(diffDays / 7);
    if (weekIdx < 1) continue;
    const end = new Date(now);
    end.setDate(now.getDate() - (weekIdx - 1) * 7);
    const existing = byWeek.get(weekIdx);
    if (existing) {
      existing.amount = round2(existing.amount + chefNet(o));
    } else {
      byWeek.set(weekIdx, { end, amount: chefNet(o) });
    }
  }
  return [...byWeek.entries()]
    .sort((a, b) => a[0] - b[0])
    .slice(0, 3)
    .map(([, v]) => ({
      date: v.end.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      amount: round2(v.amount),
      status: "Earned",
    }));
}

export function buildSummary(chef: Chef, dishes: Dish[], orders: Order[], mealsSold = 0, pickup: Sale[] = []) {
  const today = startOfDay(new Date());
  const todays = [...orders, ...pickup].filter(
    (o) => o.placedAt >= today && o.placedAt < new Date(today.getTime() + 86400_000),
  );
  const rupeeOrders = orders.filter((o) => o.currency === "INR");
  const week = weeklyBuckets([...rupeeOrders, ...pickup]);
  const mealsLeft = dishes
    .filter((d) => d.published)
    .reduce((s, d) => s + d.quantityAvailable, 0);
  const mealsTotal = dishes
    .filter((d) => d.published)
    .reduce((s, d) => s + d.quantityTotal, 0);
  const completedNet = round2(
    rupeeOrders
      .filter((o) => o.status === "completed")
      .reduce((s, o) => s + chefNet(o), 0),
  );
  return {
    chefId: chef.id,
    chefName: chef.name,
    avatarImage: chef.avatarImage,
    ordersToday: todays.length,
    revenueToday: round2(todays.filter((o) => o.currency === "INR" && o.status === "completed").reduce((s, o) => s + chefNet(o), 0)),
    rating: chef.rating,
    mealsLeft,
    mealsTotal,
    mealsSold,
    weeklyTotal: round2(week.reduce((s, b) => s + b.val, 0)),
    weeklyEarnings: week,
    availablePayout: completedNet,
    nextPayout: nextPayoutLabel(),
    actionNeeded: orders.filter((o) => o.status === "new").length,
  };
}

export function buildEarnings(chef: Chef, orders: Order[], pickup: Sale[] = []) {
  // Never add historical USD amounts to INR balances or relabel them as rupees.
  orders = orders.filter((o) => o.currency === "INR");
  // Cash is already collected by the cook. Include it in sales, never payouts.
  const sales = [...orders, ...pickup];
  const week = weeklyBuckets(sales);
  const month = monthlyBuckets(sales);
  const availableBalance = round2(
    orders
      .filter((o) => o.status === "completed")
      .reduce((s, o) => s + chefNet(o), 0),
  );
  return {
    chefId: chef.id,
    availableBalance,
    nextPayout: nextPayoutLabel(),
    weeklyTotal: round2(week.reduce((s, b) => s + b.val, 0)),
    monthlyTotal: round2(month.reduce((s, b) => s + b.val, 0)),
    weeklyChart: week,
    monthlyChart: month,
    platformFeePct: PLATFORM_FEE_PCT,
    recentPayouts: recentPayouts(orders),
  };
}
