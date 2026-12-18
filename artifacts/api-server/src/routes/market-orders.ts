import { sendDuePush } from "../lib/pushSender";
import { newOrderPush, statusPush } from "../lib/orderPush";
import { Router } from "express";
import { getAuth } from "../lib/test-auth";
import { createHash } from "node:crypto";
import { and, eq, desc, inArray, sql, lt } from "drizzle-orm";
import { pagination, page } from "../lib/market-pagination";
import { consumeWriteLimit } from "../lib/market-limits";
import { db, chefsTable, dishesTable, kitchenSettings, testOrders, notificationsTable, type TestOrderData } from "@workspace/db";
import { PlaceTestOrderBody, ChangeTestOrderBody, GetTestOrderResponse } from "@workspace/api-zod";
import { MarketError, slotTimes, indiaDay, withinServiceArea, counted, portions, roundMoney, canTransition } from "../lib/test-marketplace";
import { normalizeIndiaPhone } from "../lib/indiaPhone";
const router=Router();
export function orderResponse(o: typeof testOrders.$inferSelect) {
  // Exact kitchen address is disclosed only after chef acceptance, never publicly.
  const accepted=o.data.events.some(e=>e.status==="accepted");
  return GetTestOrderResponse.parse({id:o.id,chefId:o.chefId,status:o.status,...o.data,
    ...(!accepted?{pickupAddress:"",pickupLat:null,pickupLng:null}:{})});
}
router.get("/test-orders",async(req,res)=>{
  const user=getAuth(req).userId!;
  const {cursor,limit}=pagination(req);
  const status=String(req.query.status??"");
  if(status&&!["new","accepted","cooking","ready","completed","cancelled","active","past"].includes(status))throw new MarketError(400,"Invalid status.");
  const statuses=status==="active"?["new","accepted","cooking","ready"]:status==="past"?["completed","cancelled","declined"]:status==="cancelled"?["cancelled","declined"]:[status];
  const filter=and(lt(testOrders.id,cursor),status ? inArray(testOrders.status,statuses) : undefined);
  if(req.query.role && !["chef","customer"].includes(String(req.query.role))){res.status(400).json({error:"Invalid role."});return;}
  if(req.query.role==="chef"){
    const [chef]=await db.select().from(chefsTable).where(and(eq(chefsTable.clerkUserId,user),eq(chefsTable.status,"approved")));
    if(!chef){res.status(403).json({error:"Chef access required."});return;}
    res.json(page(await db.select().from(testOrders).where(and(eq(testOrders.chefId,chef.id),filter)).orderBy(desc(testOrders.id)).limit(limit+1),limit,orderResponse));
  }else{
    res.json(page(await db.select().from(testOrders).where(and(eq(testOrders.userId,user),filter)).orderBy(desc(testOrders.id)).limit(limit+1),limit,orderResponse));
  }
});
router.post("/test-orders",async(req,res)=>{
  const p=PlaceTestOrderBody.safeParse(req.body);
  // Old clients promised free practice checkout, even when the preference was cash.
  if(req.body?.cashAtPickupConfirmed !== true || req.body?.paymentPreference !== "cash") {
    res.status(400).json({error:"Refresh the website or update the app and confirm cash at pickup before ordering."});return;
  }
  if(!p.success){res.status(400).json({error:"Complete the order details."});return;}
  const b=p.data, user=getAuth(req).userId!;
  const phone=/^[+\d\s().-]+$/.test(b.phone)?normalizeIndiaPhone(b.phone):null;
  if(!phone || b.name.trim().length<2 || !/^[a-zA-Z0-9-]{16,80}$/.test(b.requestKey) || b.items.length<1 || b.items.length>30 ||
    new Set(b.items.map(i=>i.dishId)).size!==b.items.length || b.items.some(i=>i.quantity<1||i.quantity>100||i.dishId<1||!Number.isFinite(i.expectedPrice)||i.expectedPrice<0) ||
    !Number.isFinite(Date.parse(b.scheduledAt))){
    res.status(400).json({error:"Check contact details, pickup slot and item quantities."});return;
  }
  const requestHash=createHash("sha256").update(JSON.stringify(b)).digest("hex");
  const {order, pushId}=await db.transaction(async tx=>{
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`order-request:${user}:${b.requestKey}`}))`);
    const [prior]=await tx.select().from(testOrders).where(and(eq(testOrders.userId,user),eq(testOrders.requestKey,b.requestKey)));
    if(prior){if(prior.requestHash!==requestHash)throw new MarketError(409,"This request key was already used. Start a new checkout.");return {order:prior, pushId:null};}
    await consumeWriteLimit(tx,user,"order");
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`kitchen:${b.chefId}`}))`);
    const [chef]=await tx.select().from(chefsTable).where(and(eq(chefsTable.id,b.chefId),eq(chefsTable.status,"approved"))).for("share");
    if(!chef)throw new MarketError(404,"Kitchen not found.");
    if ([chef.name, chef.kitchenName].some(name => /\bdemo\b/i.test(name ?? ""))) throw new MarketError(409,"Sample kitchens cannot accept orders.");
    if(!withinServiceArea(b.lat,b.lng,chef.approxLat??chef.lat,chef.approxLng??chef.lng))throw new MarketError(400,"Choose a location within 15 km of this kitchen.");
    const [setting]=await tx.select().from(kitchenSettings).where(eq(kitchenSettings.chefId,chef.id));
    if(!setting)throw new MarketError(409,"This cook has not configured pickup availability yet.");
    const settings=setting.data, at=new Date(b.scheduledAt).toISOString(), day=indiaDay(new Date(at));
    if(!slotTimes(settings).includes(at))throw new MarketError(409,"That pickup slot is no longer available. Choose another.");
    const dishes=await tx.select().from(dishesTable).where(inArray(dishesTable.id,b.items.map(i=>i.dishId))).for("share");
    const prep=Math.max(30,...dishes.map(d=>d.preparationMinutes??chef.avgPrepMinutes??30));
    if(!slotTimes(settings,new Date(),prep).includes(at))throw new MarketError(409,"There is not enough preparation time for that pickup. Choose a later slot.");
    const existing=(await tx.select().from(testOrders).where(and(eq(testOrders.chefId,chef.id),eq(testOrders.serviceDate,day)))).filter(o=>o.data.isTest===false && counted(o.status));
    const items=b.items.map(i=>{
      const d=dishes.find(d=>d.id===i.dishId);
      if(!d||d.chefId!==chef.id||!d.published||d.currency!=="INR")throw new MarketError(409,"A dish is unavailable or needs an INR price. Update your cart.");
      if(d.price!==i.expectedPrice)throw new MarketError(409,`The price of ${d.name} changed. Review the current price before ordering.`);
      const used=existing.reduce((n,o)=>n+o.data.items.filter(x=>x.dishId===d.id).reduce((sum,x)=>sum+x.quantity,0),0);
      if(used+i.quantity>d.quantityAvailable)throw new MarketError(409,`Not enough portions of ${d.name} remain for this date.`);
      return {dishId:d.id,name:d.name,image:d.image,quantity:i.quantity,unitPrice:d.price};
    });
    const qty=portions(items);
    if(existing.reduce((n,o)=>n+portions(o.data.items),0)+qty>settings.dailyLimit ||
      existing.filter(o=>o.data.scheduledAt===at).reduce((n,o)=>n+portions(o.data.items),0)+qty>settings.slotCapacity)
      throw new MarketError(409,"This kitchen's pickup capacity is full. Choose another pickup slot.");
    const subtotal=roundMoney(items.reduce((n,i)=>n+roundMoney(i.quantity*i.unitPrice),0));
    const now=new Date().toISOString();
    const data:TestOrderData={paymentPreference:b.paymentPreference,chefName:chef.name,kitchenName:chef.kitchenName,customerName:b.name.trim(),phone,scheduledAt:at,placedAt:now,
      items,instructions:b.instructions.trim(),subtotal,platformFee:0,total:subtotal,prepMinutes:chef.avgPrepMinutes,
      events:[{status:"new",at:now,note:"Order placed. Pay the cook in cash at pickup."}],
      pickupArea:chef.pickupArea,pickupAddress:chef.address,pickupLat:chef.lat,pickupLng:chef.lng,isTest:false};
    const [created]=await tx.insert(testOrders).values({userId:user,chefId:chef.id,requestKey:b.requestKey,requestHash,status:"new",serviceDate:day,data}).returning();
    const rows = await tx.insert(notificationsTable).values([
      {type:"test_order",title:`New order #${created.id}`,body:`${qty} ${qty===1?"item":"items"} · Collect ₹${subtotal} in cash at pickup.`,pushStatus:"due",orderPush:newOrderPush(created.id,data),recipientChefId:chef.id,link:"/chef-portal/orders"},
      {type:"test_order",title:"Order placed",body:`Order #${created.id} is waiting for the kitchen to accept.`,recipientClerkUserId:user,link:`/test-orders/${created.id}`},
    ]).returning({id:notificationsTable.id, state:notificationsTable.pushStatus});
    return {order:created, pushId:rows.find(row=>row.state==="due")?.id};
  });
  if (pushId != null) void sendDuePush(pushId);
  res.json(orderResponse(order));
});
router.get("/test-orders/:id",async(req,res)=>{
  const id=Number(req.params.id),user=getAuth(req).userId!;
  if(!Number.isSafeInteger(id)){res.status(400).json({error:"Invalid order."});return;}
  const [order]=await db.select().from(testOrders).where(eq(testOrders.id,id));
  const [chef]=order?await db.select().from(chefsTable).where(and(eq(chefsTable.id,order.chefId),eq(chefsTable.clerkUserId,user),eq(chefsTable.status,"approved"))):[];
  if(!order || (order.userId!==user&&!chef)){res.status(404).json({error:"Order not found."});return;}
  res.json(orderResponse(order));
});
router.patch("/test-orders/:id",async(req,res)=>{
  const id=Number(req.params.id),user=getAuth(req).userId!,p=ChangeTestOrderBody.safeParse(req.body);
  if(!Number.isSafeInteger(id)||!p.success||p.data.prepMinutes<1||p.data.prepMinutes>1440){res.status(400).json({error:"Check status and preparation time."});return;}
  const b=p.data;
  const {updated, pushId}=await db.transaction(async tx=>{
    // Lock kitchen first everywhere, then order, avoiding lock-order deadlocks.
    const [found]=await tx.select().from(testOrders).where(eq(testOrders.id,id));
    if(!found)throw new MarketError(404,"Order not found.");
    await consumeWriteLimit(tx,user,"orderUpdate");
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`kitchen:${found.chefId}`}))`);
    const [o]=await tx.select().from(testOrders).where(eq(testOrders.id,id)).for("update");
    const [chef]=await tx.select().from(chefsTable).where(and(eq(chefsTable.id,o.chefId),eq(chefsTable.clerkUserId,user),eq(chefsTable.status,"approved")));
    if(o.userId!==user&&!chef)throw new MarketError(404,"Order not found.");
    if(o.data.isTest !== false)throw new MarketError(409,"Archived orders cannot be changed.");
    if(!canTransition(o.status,b.status,!!chef))throw new MarketError(409,"This order has changed or that action is not permitted.");
    if(["cancelled","declined"].includes(b.status)&&b.reason.trim().length<3)throw new MarketError(400,"Please give a reason.");
    const data={...o.data,prepMinutes:chef?b.prepMinutes:o.data.prepMinutes,
      events:[...o.data.events,{status:b.status,at:new Date().toISOString(),note:b.reason.trim()||"Status updated"}]};
    const [saved]=await tx.update(testOrders).set({status:b.status,data}).where(and(eq(testOrders.id,id),eq(testOrders.status,o.status))).returning();
    if(!saved)throw new MarketError(409,"Order changed. Refresh and retry.");
    // Preserve both in-app records, but push only to the opposite app on a real transition.
    const customerCancelled = b.status === "cancelled" && o.userId === user;
    const push = o.status !== b.status ? statusPush(id,b.status,b.reason,customerCancelled) : null;
    const rows = await tx.insert(notificationsTable).values([
      {type:"test_order", title:`Order #${id} ${b.status}`, body:b.reason.trim()||push?.title||`Your order is ${b.status}.`,
        pushStatus:push && !customerCancelled ? "due" : "none", orderPush:customerCancelled ? null : push,
        recipientClerkUserId:o.userId,link:`/test-orders/${id}`},
      {type:"test_order", title:`Order #${id} ${b.status}`, body:b.reason.trim()||`Order status: ${b.status}.`,
        pushStatus:push && customerCancelled ? "due" : "none", orderPush:customerCancelled ? push : null,
        recipientChefId:o.chefId,link:"/chef-portal/orders"},
    ]).returning({id:notificationsTable.id, state:notificationsTable.pushStatus});
    return {updated:saved, pushId:rows.find(row=>row.state==="due")?.id};
  });
  if (pushId != null) void sendDuePush(pushId);
  res.json(orderResponse(updated));
});
export default router;
