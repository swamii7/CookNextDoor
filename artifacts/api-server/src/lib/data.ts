import { inArray } from "drizzle-orm";
import {
  db,
  chefsTable,
  orderItemsTable,
  type Order,
} from "@workspace/db";
import { toOrderResponse } from "./marketplace";

export async function assembleOrders(orderRows: Order[]) {
  if (orderRows.length === 0) return [];

  const orderIds = orderRows.map((o) => o.id);
  const chefIds = [...new Set(orderRows.map((o) => o.chefId))];

  const [items, chefs] = await Promise.all([
    db
      .select()
      .from(orderItemsTable)
      .where(inArray(orderItemsTable.orderId, orderIds)),
    db.select().from(chefsTable).where(inArray(chefsTable.id, chefIds)),
  ]);

  const chefMap = new Map(chefs.map((c) => [c.id, c]));
  const itemsByOrder = new Map<number, typeof items>();
  for (const it of items) {
    const list = itemsByOrder.get(it.orderId) ?? [];
    list.push(it);
    itemsByOrder.set(it.orderId, list);
  }

  return orderRows.flatMap((o) => {
    const chef = chefMap.get(o.chefId);
    if (!chef) return [];
    return [toOrderResponse(o, chef, itemsByOrder.get(o.id) ?? [])];
  });
}
