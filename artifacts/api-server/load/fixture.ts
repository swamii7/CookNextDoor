import { sql } from "drizzle-orm";
import { db, chefsTable, dishesTable, type TestOrderData } from "@workspace/db";

export async function seed(distribution: "uniform" | "concentrated") {
  // This helper is only invoked after the disposable-cluster guard in the harness.
  await db.execute(sql`truncate market_test_reviews, market_support_cases, market_favorites,
    market_test_orders, market_write_limits, dishes, chefs restart identity cascade`);
  await db.insert(chefsTable).values(Array.from({ length: 100 }, (_, i) => ({
    name: `Synthetic kitchen ${i}`, clerkUserId: `chef-${i}`, status: "approved",
  })));
  await db.insert(dishesTable).values(Array.from({ length: 1000 }, (_, i) => ({
    chefId: 1 + i % 100, name: `Synthetic thali ${i}`, price: 125, currency: "INR",
    cuisine: i % 2 ? "Indian" : "Maharashtrian", published: true, quantityAvailable: 20,
  })));
  const data: TestOrderData = {
    chefName: "Synthetic", kitchenName: "Synthetic", customerName: "Synthetic",
    phone: "+919876543210", scheduledAt: "2026-01-01T06:30:00.000Z",
    placedAt: "2026-01-01T06:30:00.000Z",
    items: [{ dishId: 1, name: "Synthetic thali", image: "", quantity: 2, unitPrice: 125 }],
    instructions: "", subtotal: 250, platformFee: 2, total: 252, prepMinutes: 30,
    events: [], pickupArea: "Mumbai", pickupAddress: "", pickupLat: null, pickupLng: null, isTest: true,
  };
  const chef = distribution === "uniform"
    ? sql`1 + (g % 100)` : sql`1 + case when g % 10 < 5 then g % 5 else 5 + ((g / 10) % 95) end`;
  const customer = distribution === "uniform"
    ? sql`g % 2000` : sql`case when g % 10 < 8 then (g / 10) % 400 else 400 + ((g / 10) % 1600) end`;
  await db.execute(sql`insert into market_test_orders(user_id,chef_id,request_key,request_hash,status,service_date,data)
    select 'customer-' || (${customer}),${chef},'seed-'||g,'synthetic',
    case when g%2=0 then 'completed' else 'cancelled' end,
    ('2026-01-01'::date + (g%90))::text,${JSON.stringify(data)}::jsonb
    from generate_series(1,100000) g`);
  await db.execute(sql`insert into market_support_cases(user_id,subject,status,messages,created_at)
    select 'customer-'||(g%2000),'Synthetic case','open','[]'::jsonb,'2026-01-01'
    from generate_series(1,10000) g`);
  await db.execute(sql`insert into market_test_reviews(order_id,user_id,chef_id,data)
    select id,user_id,chef_id,
    '{"customerName":"Synthetic","rating":5,"comment":"Synthetic","response":"","hidden":false,"reportReason":"","createdAt":"2026-01-01","audit":[]}'::jsonb
    from market_test_orders where id%10=0`);
  await db.execute(sql`insert into market_favorites(user_id,dish_id)
    select 'customer-'||(g%2000),1+(g/2000) from generate_series(0,19999) g`);
  for (const table of ["chefs", "dishes", "market_test_orders", "market_support_cases", "market_test_reviews", "market_favorites"]) {
    await db.execute(sql`analyze ${sql.identifier(table)}`);
  }
}
