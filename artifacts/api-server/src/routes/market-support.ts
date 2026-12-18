import { Router } from "express";
import { getAuth } from "../lib/test-auth";
import { and, eq, desc, lt, sql } from "drizzle-orm";
import { pagination, page } from "../lib/market-pagination";
import { consumeWriteLimit } from "../lib/market-limits";
import { db, chefsTable, testOrders, supportCases, marketReviews } from "@workspace/db";
import { CreateSupportCaseBody, ReplySupportCaseBody, AddTestReviewBody, ReplyMarketReviewBody, ReportMarketReviewBody, ModerateMarketReviewBody } from "@workspace/api-zod";
import { requireAdminAuth } from "../middleware/admin-auth";
import { requireChefAuth } from "../middleware/chef-auth";
import { MarketError } from "../lib/test-marketplace";
export const supportRouter=Router();
export const adminMarketRouter=Router();
const caseView=(r:typeof supportCases.$inferSelect)=>({id:r.id,subject:r.subject,orderId:r.orderId,status:r.status,messages:r.messages,createdAt:r.createdAt});
const reviewView=(r:typeof marketReviews.$inferSelect)=> {
  const {audit:_,...data}=r.data;
  return {id:r.id,orderId:r.orderId,chefId:r.chefId,...data};
};
supportRouter.get("/support",async(req,res)=>{
  const {cursor,limit}=pagination(req);
  res.json(page(await db.select().from(supportCases).where(and(eq(supportCases.userId,getAuth(req).userId!),lt(supportCases.id,cursor))).orderBy(desc(supportCases.id)).limit(limit+1),limit,caseView));
});
supportRouter.post("/support",async(req,res)=>{
  const user=getAuth(req).userId!,p=CreateSupportCaseBody.safeParse(req.body);
  if(!p.success||p.data.subject.trim().length<3||p.data.message.trim().length<3){res.status(400).json({error:"Add a subject and describe the issue."});return;}
  if(p.data.orderId!==null){
    const [o]=await db.select().from(testOrders).where(eq(testOrders.id,p.data.orderId));
    const [chef]=o?await db.select().from(chefsTable).where(and(eq(chefsTable.id,o.chefId),eq(chefsTable.clerkUserId,user),eq(chefsTable.status,"approved"))):[];
    if(!o||(o.userId!==user&&!chef)){res.status(404).json({error:"Order not found."});return;}
  }
  const at=new Date().toISOString();
  const row=await db.transaction(async tx=>{
    await consumeWriteLimit(tx,user,"support");
    return (await tx.insert(supportCases).values({userId:user,subject:p.data.subject.trim(),orderId:p.data.orderId,
      messages:[{author:"Requester",message:p.data.message.trim(),at}],createdAt:at}).returning())[0];
  });
  res.json(caseView(row));
});
supportRouter.patch("/support/:id",async(req,res)=>{
  const id=Number(req.params.id),p=ReplySupportCaseBody.safeParse(req.body),user=getAuth(req).userId!;
  if(!Number.isSafeInteger(id)||!p.success||!p.data.message.trim()){res.status(400).json({error:"Enter a message."});return;}
  const row=await db.transaction(async tx=>{
    const [r]=await tx.select().from(supportCases).where(and(eq(supportCases.id,id),eq(supportCases.userId,user))).for("update");
    if(!r)throw new MarketError(404,"Support case not found.");
    if(r.messages.length>=100)throw new MarketError(409,"This case has reached 100 messages. Open a new case referencing this one.");
    await consumeWriteLimit(tx,user,"supportReply");
    // Requesters may reopen or resolve their own case; only staff set in_progress.
    if(p.data.status==="in_progress"&&r.status!=="in_progress")throw new MarketError(403,"Only support staff can mark a case in progress.");
    return (await tx.update(supportCases).set({status:p.data.status,messages:[...r.messages,{author:"Requester",message:p.data.message.trim(),at:new Date().toISOString()}]}).where(eq(supportCases.id,id)).returning())[0];
  });
  res.json(caseView(row));
});
supportRouter.get("/reviews",async(req,res)=>{
  const user=getAuth(req).userId!;
  const {cursor,limit}=pagination(req);
  const orderId=req.query.orderId===undefined?undefined:Number(req.query.orderId);
  if(orderId!==undefined&&(!Number.isSafeInteger(orderId)||orderId<1))throw new MarketError(400,"Invalid order.");
  const filter=and(lt(marketReviews.id,cursor),orderId?eq(marketReviews.orderId,orderId):undefined);
  if(req.query.role&& !["chef","customer"].includes(String(req.query.role))){res.status(400).json({error:"Invalid role."});return;}
  if(req.query.role==="chef"){
    const [chef]=await db.select().from(chefsTable).where(and(eq(chefsTable.clerkUserId,user),eq(chefsTable.status,"approved")));
    if(!chef){res.status(403).json({error:"Chef access required."});return;}
    res.json(page(await db.select().from(marketReviews).where(and(eq(marketReviews.chefId,chef.id),filter)).orderBy(desc(marketReviews.id)).limit(limit+1),limit,reviewView));
  }else res.json(page(await db.select().from(marketReviews).where(and(eq(marketReviews.userId,user),filter)).orderBy(desc(marketReviews.id)).limit(limit+1),limit,reviewView));
});
supportRouter.post("/test-orders/:id/review",async(req,res)=>{
  const id=Number(req.params.id),user=getAuth(req).userId!,p=AddTestReviewBody.safeParse(req.body);
  if(!Number.isSafeInteger(id)||!p.success){res.status(400).json({error:"Choose a rating from 1 to 5. Optional comments must be at most 1000 characters."});return;}
  const [o]=await db.select().from(testOrders).where(and(eq(testOrders.id,id),eq(testOrders.userId,user)));
  if(!o){res.status(404).json({error:"Order not found."});return;}
  if(o.status!=="completed" || o.data.isTest !== false){res.status(409).json({error:"Only completed pickup orders can be reviewed."});return;}
  const r=await db.transaction(async tx=>{
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`market-review:${id}`}))`);
    const [prior]=await tx.select().from(marketReviews).where(eq(marketReviews.orderId,id));
    if(prior)return null;
    await consumeWriteLimit(tx,user,"review");
    return (await tx.insert(marketReviews).values({orderId:id,userId:user,chefId:o.chefId,data:{customerName:o.data.customerName,
    rating:p.data.rating,comment:(p.data.comment??"").trim(),response:"",hidden:false,reportReason:"",createdAt:new Date().toISOString(),audit:[]}}).onConflictDoNothing().returning()
    )[0];
  });
  if(!r){res.status(409).json({error:"You already reviewed this order."});return;}
  res.json(reviewView(r));
});
supportRouter.put("/reviews/:id/reply",requireChefAuth,async(req,res)=>{
  const id=Number(req.params.id),p=ReplyMarketReviewBody.safeParse(req.body);
  if(!Number.isSafeInteger(id)||!p.success||!p.data.response.trim()){res.status(400).json({error:"Enter your reply."});return;}
  const row=await db.transaction(async tx=>{
    const [r]=await tx.select().from(marketReviews).where(and(eq(marketReviews.id,id),eq(marketReviews.chefId,req.authenticatedChefId!))).for("update");
    if(!r)throw new MarketError(404,"Review not found.");
    if(r.data.audit.length>=100)throw new MarketError(409,"Review history limit reached. Contact support.");
    await consumeWriteLimit(tx,getAuth(req).userId!,"reviewWrite");
    const data={...r.data,response:p.data.response.trim(),audit:[...r.data.audit,{author:"Chef",message:"Updated reply",at:new Date().toISOString()}]};
    return (await tx.update(marketReviews).set({data}).where(eq(marketReviews.id,id)).returning())[0];
  });
  res.json(reviewView(row));
});
supportRouter.post("/reviews/:id/report",async(req,res)=>{
  const id=Number(req.params.id),p=ReportMarketReviewBody.safeParse(req.body),user=getAuth(req).userId!;
  if(!Number.isSafeInteger(id)||!p.success||p.data.reason.trim().length<3){res.status(400).json({error:"Describe the concern."});return;}
  await db.transaction(async tx=>{
    const [r]=await tx.select().from(marketReviews).where(eq(marketReviews.id,id)).for("update");
    const [chef]=r?await tx.select().from(chefsTable).where(and(eq(chefsTable.id,r.chefId),eq(chefsTable.clerkUserId,user),eq(chefsTable.status,"approved"))):[];
    if(!r||(r.userId!==user&&!chef))throw new MarketError(404,"Review not found.");
    if(r.data.audit.length>=100)throw new MarketError(409,"Review history limit reached. Contact support.");
    await consumeWriteLimit(tx,user,"reviewWrite");
    await tx.update(marketReviews).set({data:{...r.data,reportReason:p.data.reason.trim(),audit:[...r.data.audit,{author:chef?"Chef":"Customer",message:p.data.reason.trim(),at:new Date().toISOString()}]}}).where(eq(marketReviews.id,id));
  });
  res.json({ok:true});
});
adminMarketRouter.use(requireAdminAuth);
adminMarketRouter.get("/support",async(req,res)=>{
  const {cursor,limit}=pagination(req);
  const status=String(req.query.status??"");
  if(status&&!["open","in_progress","resolved"].includes(status))throw new MarketError(400,"Invalid status.");
  res.json(page(await db.select().from(supportCases).where(and(lt(supportCases.id,cursor),status?eq(supportCases.status,status):undefined)).orderBy(desc(supportCases.id)).limit(limit+1),limit,caseView));
});
adminMarketRouter.patch("/support/:id",async(req,res)=>{
  const id=Number(req.params.id),p=ReplySupportCaseBody.safeParse(req.body);
  if(!Number.isSafeInteger(id)||!p.success||!p.data.message.trim()){res.status(400).json({error:"Enter a response."});return;}
  const row=await db.transaction(async tx=>{
    const [r]=await tx.select().from(supportCases).where(eq(supportCases.id,id)).for("update");
    if(!r)throw new MarketError(404,"Case not found.");
    if(r.messages.length>=100)throw new MarketError(409,"Case history limit reached. Open a new case.");
    return (await tx.update(supportCases).set({status:p.data.status,messages:[...r.messages,{author:"Support",message:p.data.message.trim(),at:new Date().toISOString()}]}).where(eq(supportCases.id,id)).returning())[0];
  });
  res.json(caseView(row));
});
adminMarketRouter.get("/reviews",async(req,res)=>{
  const {cursor,limit}=pagination(req);
  res.json(page(await db.select().from(marketReviews).where(lt(marketReviews.id,cursor)).orderBy(desc(marketReviews.id)).limit(limit+1),limit,r=>({...reviewView(r),audit:r.data.audit})));
});
adminMarketRouter.patch("/reviews/:id",async(req,res)=>{
  const id=Number(req.params.id),p=ModerateMarketReviewBody.safeParse(req.body);
  if(!Number.isSafeInteger(id)||!p.success||p.data.note.trim().length<3){res.status(400).json({error:"Add a moderation reason."});return;}
  const row=await db.transaction(async tx=>{
    const [r]=await tx.select().from(marketReviews).where(eq(marketReviews.id,id)).for("update");
    if(!r)throw new MarketError(404,"Review not found.");
    if(r.data.audit.length>=100)throw new MarketError(409,"Review history limit reached.");
    return (await tx.update(marketReviews).set({data:{...r.data,hidden:p.data.hidden,reportReason:"",
      audit:[...r.data.audit,{author:"Admin",message:`${p.data.hidden?"Hidden":"Restored"}: ${p.data.note.trim()}`,at:new Date().toISOString()}]}}).where(eq(marketReviews.id,id)).returning())[0];
  });
  res.json({...reviewView(row),audit:row.data.audit});
});
