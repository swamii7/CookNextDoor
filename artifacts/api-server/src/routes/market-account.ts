import { Router } from "express";
import { getAuth } from "../lib/test-auth";
import { and, eq, sql, lt, desc, inArray } from "drizzle-orm";
import { pagination, page } from "../lib/market-pagination";
import { MarketError } from "../lib/test-marketplace";
import { db, dishesTable, marketProfiles, marketAddresses, marketFavorites } from "@workspace/db";
import { SaveMarketProfileBody, AddMarketAddressBody, SaveMarketFavoriteBody } from "@workspace/api-zod";
import { normalizeIndiaPhone } from "../lib/indiaPhone";
import { cleanEmail, sendWelcomeEmail } from "../lib/welcomeEmail";
const router = Router();
router.get("/profile", async (req,res) => {
  const [profile] = await db.select().from(marketProfiles).where(eq(marketProfiles.userId,getAuth(req).userId!));
  res.json({name: profile?.name ?? "", phone: profile?.phone ?? "", email: profile?.email ?? ""});
});
router.put("/profile", async (req,res) => {
  const p = SaveMarketProfileBody.safeParse(req.body);
  const phone = p.success && /^[+\d\s().-]+$/.test(p.data.phone) ? normalizeIndiaPhone(p.data.phone) : null;
  if (!p.success || p.data.name.trim().length < 2 || !phone) {res.status(400).json({error:"Enter your name and a valid mobile number."});return;}
  const userId = getAuth(req).userId!;
  // Older app versions don't send an email: leave the saved one alone.
  const email = p.data.email === undefined ? undefined : cleanEmail(p.data.email);
  if (email === null) {res.status(400).json({error:"Enter a valid email address, or leave it blank."});return;}
  const data = {name:p.data.name.trim(),phone,...(email === undefined ? {} : {email: email || null})};
  // The first email an account saves queues one welcome email in the same write.
  const [row] = await db.insert(marketProfiles).values({userId,...data,welcomeStatus:email ? "due" : null}).onConflictDoUpdate({target:marketProfiles.userId,
    set:{...data,...(email ? {welcomeStatus:sql`coalesce(${marketProfiles.welcomeStatus}, 'due')`} : {})}}).returning();
  if (row.welcomeStatus === "due") void sendWelcomeEmail(userId);
  res.json({name:row.name,phone:row.phone,email:row.email ?? ""});
});
router.get("/addresses", async (req,res) => {
  const rows = await db.select().from(marketAddresses).where(eq(marketAddresses.userId,getAuth(req).userId!));
  res.json(rows.map(r=>({id:r.id,...r.data})));
});
router.post("/addresses", async (req,res) => {
  const p = AddMarketAddressBody.safeParse(req.body);
  if (!p.success || p.data.address.trim().length < 5 || Math.abs(p.data.lat)>90 || Math.abs(p.data.lng)>180) {res.status(400).json({error:"Confirm a valid address and map pin."});return;}
  const userId = getAuth(req).userId!;
  const row = await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`address:${userId}`}))`);
    const rows = await tx.select().from(marketAddresses).where(eq(marketAddresses.userId,userId));
    if (rows.length >= 20) return null;
    return (await tx.insert(marketAddresses).values({userId,data:p.data}).returning())[0];
  });
  if (!row) {res.status(400).json({error:"You can save up to 20 addresses."});return;}
  res.json({id:row.id,...row.data});
});
router.put("/addresses/:id", async (req,res) => {
  const id = Number(req.params.id), p = AddMarketAddressBody.safeParse(req.body);
  if (!Number.isSafeInteger(id) || !p.success || p.data.address.trim().length<5 || Math.abs(p.data.lat)>90 || Math.abs(p.data.lng)>180) {res.status(400).json({error:"Check the address and map pin."});return;}
  const [row] = await db.update(marketAddresses).set({data:p.data}).where(and(eq(marketAddresses.id,id),eq(marketAddresses.userId,getAuth(req).userId!))).returning();
  if (!row) {res.status(404).json({error:"Address not found."});return;}
  res.json({id:row.id,...row.data});
});
router.delete("/addresses/:id", async (req,res) => {
  const id=Number(req.params.id);
  if (!Number.isSafeInteger(id)) {res.status(400).json({error:"Invalid address"});return;}
  const rows=await db.delete(marketAddresses).where(and(eq(marketAddresses.id,id),eq(marketAddresses.userId,getAuth(req).userId!))).returning();
  if (!rows.length) {res.status(404).json({error:"Address not found."});return;}
  res.json({ok:true});
});
router.get("/favorites", async (req,res) => {
  const {cursor,limit}=pagination(req);
  const dishId=req.query.dishId===undefined?undefined:Number(req.query.dishId);
  if(dishId!==undefined&&(!Number.isSafeInteger(dishId)||dishId<1))throw new MarketError(400,"Invalid dish.");
  if(req.query.dishIds!==undefined){
    const ids=String(req.query.dishIds).split(",").map(Number);
    if(ids.length>50||ids.some(id=>!Number.isSafeInteger(id)||id<1))throw new MarketError(400,"Choose up to 50 dishes.");
    const items=await db.select({dishId:marketFavorites.dishId}).from(marketFavorites)
      .where(and(eq(marketFavorites.userId,getAuth(req).userId!),inArray(marketFavorites.dishId,ids)));
    res.json({items,nextCursor:null});return;
  }
  const rows=await db.select().from(marketFavorites).where(and(eq(marketFavorites.userId,getAuth(req).userId!),lt(marketFavorites.dishId,cursor),dishId?eq(marketFavorites.dishId,dishId):undefined)).orderBy(desc(marketFavorites.dishId)).limit(limit+1);
  res.json(page(rows.map(r=>({...r,id:r.dishId})),limit,r=>({dishId:r.dishId})));
});
router.post("/favorites", async (req,res) => {
  const p=SaveMarketFavoriteBody.safeParse(req.body);
  if (!p.success || p.data.dishId<1) {res.status(400).json({error:"Choose a dish."});return;}
  const [dish]=await db.select().from(dishesTable).where(and(eq(dishesTable.id,p.data.dishId),eq(dishesTable.published,true)));
  if (!dish) {res.status(404).json({error:"Dish not found."});return;}
  await db.insert(marketFavorites).values({userId:getAuth(req).userId!,dishId:p.data.dishId}).onConflictDoNothing();
  res.json({ok:true});
});
router.delete("/favorites/:id", async (req,res) => {
  const id=Number(req.params.id);
  if (!Number.isSafeInteger(id)) {res.status(400).json({error:"Invalid dish"});return;}
  await db.delete(marketFavorites).where(and(eq(marketFavorites.dishId,id),eq(marketFavorites.userId,getAuth(req).userId!)));
  res.json({ok:true});
});
export default router;
