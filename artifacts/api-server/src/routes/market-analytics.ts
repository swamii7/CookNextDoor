import { Router } from "express";
import { getAuth } from "../lib/test-auth";
import { and, eq, sql } from "drizzle-orm";
import { db, chefsTable, testOrders } from "@workspace/db";
import { MarketError } from "../lib/test-marketplace";
const router=Router();
router.get("/test-analytics",async(req,res)=>{
  const from=String(req.query.from??""),to=String(req.query.to??"");
  const valid=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
  if(!valid(from)||!valid(to)||from>to||(Date.parse(to)-Date.parse(from))/86400000>365)
    throw new MarketError(400,"Choose a valid date range of at most 366 days.");
  const [chef]=await db.select({id:chefsTable.id}).from(chefsTable).where(and(eq(chefsTable.clerkUserId,getAuth(req).userId!),eq(chefsTable.status,"approved")));
  if(!chef)throw new MarketError(403,"Chef access required.");
  // Aggregate in PostgreSQL: never transfer the order ledger to calculate totals.
  const filter=sql`chef_id=${chef.id} and data->'isTest' = 'false'::jsonb and service_date between ${from} and ${to}`;
  const result=await db.transaction(async tx=>{
    await tx.execute(sql`set transaction isolation level repeatable read`);
    const days=await tx.execute(sql`
      select service_date as date, count(*)::int as orders,
        count(*) filter(where status='completed')::int as completed,
        count(*) filter(where status in ('cancelled','declined'))::int as cancelled,
        coalesce(sum((data->>'subtotal')::numeric) filter(where status='completed'),0)::float8 as gross,
        coalesce(sum((data->>'platformFee')::numeric) filter(where status='completed'),0)::float8 as fees
      from ${testOrders} where ${filter} group by service_date order by service_date desc`);
    const top=await tx.execute(sql`
      select item->>'name' as name, sum((item->>'quantity')::int)::int as qty,
        sum((item->>'quantity')::numeric*(item->>'unitPrice')::numeric)::float8 as value
      from ${testOrders}, lateral jsonb_array_elements(data->'items') item
      where ${filter} and status='completed' group by item->>'name'
      order by qty desc, name limit 5`);
    return {days:days.rows,top:top.rows};
  });
  res.json(result);
});
export default router;
