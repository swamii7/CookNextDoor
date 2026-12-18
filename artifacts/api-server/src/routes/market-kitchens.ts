import { Router } from "express";
import { and, eq, sql, inArray } from "drizzle-orm";
import { db, chefsTable, dishesTable, kitchenSettings, testOrders } from "@workspace/db";
import { SaveKitchenSettingsBody } from "@workspace/api-zod";
import { requireChefAuth } from "../middleware/chef-auth";
import { DEFAULT_KITCHEN, validSettings, kitchenOpen, slotTimes, counted, portions, indiaDay } from "../lib/test-marketplace";
export const kitchenRouter = Router();
// A cook who never saved a schedule has no pickup windows (see /slots and order placement),
// so never present the default hours as if they were real.
const NOT_CONFIGURED_REASON="This cook hasn't set pickup hours yet.";
const kitchenStatus=(chefId:number,saved:typeof DEFAULT_KITCHEN|null|undefined)=>{
  if(!saved)return {chefId,settings:{...DEFAULT_KITCHEN,openDays:[]},available:false,reason:NOT_CONFIGURED_REASON};
  const reason=kitchenOpen(saved);return {chefId,settings:saved,available:!reason,reason};
};
kitchenRouter.get("/",async(req,res)=>{
  const raw=String(req.query.ids??"").split(",");
  const ids=[...new Set(raw.map(Number))];
  if(raw.length>50||ids.some(id=>!Number.isSafeInteger(id)||id<1)){
    res.status(400).json({error:"Choose between 1 and 50 kitchen IDs."});return;
  }
  const rows=await db.select({id:chefsTable.id,settings:kitchenSettings.data}).from(chefsTable)
    .leftJoin(kitchenSettings,eq(kitchenSettings.chefId,chefsTable.id))
    .where(and(inArray(chefsTable.id,ids),eq(chefsTable.status,"approved")));
  res.json(rows.map(r=>kitchenStatus(r.id,r.settings)));
});
kitchenRouter.get("/:id", async (req,res) => {
  const id=Number(req.params.id);
  if(!Number.isSafeInteger(id)){res.status(400).json({error:"Invalid kitchen."});return;}
  const [chef]=await db.select().from(chefsTable).where(and(eq(chefsTable.id,id),eq(chefsTable.status,"approved")));
  if(!chef){res.status(404).json({error:"Kitchen not found."});return;}
  const [row]=await db.select().from(kitchenSettings).where(eq(kitchenSettings.chefId,id));
  res.json(kitchenStatus(id,row?.data));
});
kitchenRouter.put("/:id", requireChefAuth, async (req,res) => {
  const id=Number(req.params.id), p=SaveKitchenSettingsBody.safeParse(req.body);
  if(id!==req.authenticatedChefId){res.status(403).json({error:"This is not your kitchen."});return;}
  if(!p.success || !validSettings(p.data)){res.status(400).json({error:"Check opening days, hours, holidays and capacity limits. Slots must be 15, 30 or 60 minutes."});return;}
  await db.transaction(async tx=>{
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`kitchen:${id}`}))`);
    await tx.insert(kitchenSettings).values({chefId:id,data:p.data}).onConflictDoUpdate({target:kitchenSettings.chefId,set:{data:p.data}});
  });
  res.json(p.data);
});
kitchenRouter.get("/:id/slots", async (req,res) => {
  const id=Number(req.params.id);
  if(!Number.isSafeInteger(id)){res.status(400).json({error:"Invalid kitchen."});return;}
  const [chef]=await db.select().from(chefsTable).where(and(eq(chefsTable.id,id),eq(chefsTable.status,"approved")));
  if(!chef){res.status(404).json({error:"Kitchen not found."});return;}
  const [row]=await db.select().from(kitchenSettings).where(eq(kitchenSettings.chefId,id));
  // Do not advertise invented hours when the cook has never saved a schedule.
  if(!row){res.json([]);return;}
  const s=row.data;
  const dishes=await db.select().from(dishesTable).where(and(eq(dishesTable.chefId,id),eq(dishesTable.published,true),eq(dishesTable.currency,"INR")));
  const orders=await db.select().from(testOrders).where(and(eq(testOrders.chefId,id),sql`${testOrders.serviceDate} >= ${indiaDay(new Date())}`));
  const used=orders.filter(o=>o.data.isTest===false && counted(o.status));
  res.json(slotTimes(s).map(at=>({
    at,
    stock: dishes.map(d=>({
      dishId:d.id,
      preparationMinutes:Math.max(30,d.preparationMinutes??chef.avgPrepMinutes??30),
      remaining:Math.max(0,d.quantityAvailable-used.filter(o=>o.serviceDate===indiaDay(new Date(at))).reduce((n,o)=>n+o.data.items.filter(i=>i.dishId===d.id).reduce((m,i)=>m+i.quantity,0),0)),
    })),
    remaining: Math.max(0,Math.min(
      s.slotCapacity-used.filter(o=>o.data.scheduledAt===at).reduce((n,o)=>n+portions(o.data.items),0),
      s.dailyLimit-used.filter(o=>o.serviceDate===indiaDay(new Date(at))).reduce((n,o)=>n+portions(o.data.items),0),
    )),
  })));
});
