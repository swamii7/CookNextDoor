import { beforeAll,afterAll,describe,it,expect,vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { eq,inArray,or } from "drizzle-orm";
import { db,chefsTable,dishesTable,kitchenSettings,testOrders,notificationsTable,marketProfiles,marketAddresses,marketFavorites,marketReviews,supportCases } from "@workspace/db";
import { DEFAULT_KITCHEN,slotTimes } from "../lib/test-marketplace";
vi.mock("@clerk/express",()=>({getAuth:(req:express.Request)=>({userId:req.headers["x-test-user"]??null})}));
vi.mock("../middleware/admin-auth",()=>({
  requireAdminAuth:(req:express.Request,res:express.Response,next:express.NextFunction)=>{
    if(req.headers["x-test-admin"]!=="yes"){res.status(401).json({error:"Admin required"});return;}next();
  },
}));
import router from "./marketplace";
import chefRouter from "./chefs";

// Real PostgreSQL transactions exercise concurrency and persistence; auth is injected ONLY in this test server.
describe.skipIf(!process.env.DATABASE_URL)("marketplace API with PostgreSQL",()=>{
  let server:Server,base:string,chefId:number,dishId:number,orderId:number;
  const prefix=`market-test-${randomUUID()}`, customer=`${prefix}-customer`, owner=`${prefix}-chef`, stranger=`${prefix}-stranger`;
  const request=(path:string,method="GET",body?:unknown,user=customer,admin=false)=>fetch(`${base}${path}`,{
    method,headers:{"Content-Type":"application/json",...(user?{"x-test-user":user}:{}),...(admin?{"x-test-admin":"yes"}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),
  });
  const payload=()=>({paymentPreference:"cash",cashAtPickupConfirmed:true,requestKey:randomUUID(),chefId,items:[{dishId,quantity:1,expectedPrice:125}],scheduledAt:slotTimes(DEFAULT_KITCHEN)[0],
    name:"Integration Customer",phone:"9876543210",instructions:"Test only",lat:19.076,lng:72.8777});
  const analytics=async()=>{
    const r=await request("/market/test-analytics?from=2020-01-01&to=2020-01-02","GET",undefined,owner);
    expect(r.status).toBe(200);
    const today=new Date().toISOString().slice(0,10);
    const end=new Date(Date.now()+8*86400000).toISOString().slice(0,10);
    const data=await(await request(`/market/test-analytics?from=${today}&to=${end}`,"GET",undefined,owner)).json();
    return data.days.reduce((a:{orders:number;completed:number;cancelled:number;gross:number},d:typeof a)=>({
      orders:a.orders+d.orders,completed:a.completed+d.completed,cancelled:a.cancelled+d.cancelled,gross:a.gross+d.gross,
    }),{orders:0,completed:0,cancelled:0,gross:0});
  };
  beforeAll(async()=>{
    const [chef]=await db.insert(chefsTable).values({name:`Test ${prefix}`,kitchenName:"Integration kitchen",clerkUserId:owner,
      lat:19.076,lng:72.8777,approxLat:19.076,approxLng:72.8777,address:"Private integration address",pickupArea:"Mumbai"}).returning();
    chefId=chef.id;
    const [dish]=await db.insert(dishesTable).values({chefId,name:"Integration thali",price:125,currency:"INR",quantityAvailable:1,quantityTotal:1,published:true}).returning();
    dishId=dish.id;
    const app=express();app.use(express.json(),router,chefRouter);
    app.use((err:Error,_req:express.Request,res:express.Response,_next:express.NextFunction)=>res.status(500).json({error:err.message}));
    server=app.listen(0,"127.0.0.1");await new Promise<void>(r=>server.once("listening",r));
    const address=server.address();if(!address||typeof address==="string")throw Error("No port");
    base=`http://127.0.0.1:${address.port}`;
  });
  afterAll(async()=>{
    if(server)await new Promise<void>(r=>server.close(()=>r()));
    for(const table of [marketProfiles,marketAddresses,marketFavorites,supportCases]){
      await db.delete(table).where(inArray(table.userId,[customer,owner,stranger]));
    }
    if(chefId){
      await db.delete(marketReviews).where(eq(marketReviews.chefId,chefId));
      await db.delete(notificationsTable).where(or(eq(notificationsTable.recipientChefId,chefId),inArray(notificationsTable.recipientClerkUserId,[customer,owner,stranger])));
      await db.delete(testOrders).where(eq(testOrders.chefId,chefId));
      await db.delete(kitchenSettings).where(eq(kitchenSettings.chefId,chefId));
      await db.delete(dishesTable).where(eq(dishesTable.chefId,chefId));
      await db.delete(chefsTable).where(eq(chefsTable.id,chefId));
    }
  });
  it("requires authentication and isolates profile/address/favourites",async()=>{
    expect((await request("/market/profile","GET",undefined,"")).status).toBe(401);
    expect((await request("/market/profile","PUT",{name:"A",phone:"bad"})).status).toBe(400);
    expect((await request("/market/profile","PUT",{name:"Test Neighbour",phone:"9876543210"})).status).toBe(200);
    expect(await (await request("/market/profile")).json()).toMatchObject({phone:"+919876543210"});
    const address=await(await request("/market/addresses","POST",{label:"Home",address:"Mumbai test address",lat:19.076,lng:72.8777})).json();
    expect((await request(`/market/addresses/${address.id}`,"DELETE",undefined,stranger)).status).toBe(404);
    expect((await request("/market/favorites","POST",{dishId})).status).toBe(200);
    expect(await(await request("/market/favorites","GET",undefined,stranger)).json()).toEqual({items:[],nextCursor:null});
    expect((await request(`/market/addresses/${address.id}`,"DELETE")).status).toBe(200);
  });
  it("enforces settings ownership, pause and price/serviceability checks",async()=>{
    expect(await (await request(`/market/kitchens/${chefId}/slots`)).json()).toEqual([]);
    expect((await request("/market/test-orders","POST",payload())).status).toBe(409);
    expect((await request(`/market/kitchens/${chefId}`,"PUT",DEFAULT_KITCHEN)).status).toBe(403);
    expect((await request(`/market/kitchens/${chefId}`,"PUT",{...DEFAULT_KITCHEN,paused:true},owner)).status).toBe(200);
    expect((await request("/market/test-orders","POST",payload())).status).toBe(409);
    expect(await (await request(`/market/kitchens/${chefId}/slots`)).json()).toEqual([]);
    await request(`/market/kitchens/${chefId}`,"PUT",DEFAULT_KITCHEN,owner);
    const slots=await(await request(`/market/kitchens/${chefId}/slots`)).json();
    expect(slots[0]).toMatchObject({remaining:20,stock:[{dishId,remaining:1}]});
    expect((await request("/market/test-orders","POST",{...payload(),lat:28,lng:77})).status).toBe(400);
    expect((await request("/market/test-orders","POST",{...payload(),items:[{dishId,quantity:1,expectedPrice:1}]})).status).toBe(409);
  });
  it("rejects legacy checkout, unconfirmed orders and non-cash requests", async()=>{
    for(const change of [{cashAtPickupConfirmed:undefined},{cashAtPickupConfirmed:false},{paymentPreference:"upi"}]){
      const r=await request("/market/test-orders","POST",{...payload(),...change});
      expect(r.status).toBe(400);
      expect((await r.json()).error).toContain("cash at pickup");
    }
    expect((await analytics()).orders).toBe(0);
  });
  it("reserves last daily portion atomically without touching actual stock and retries idempotently",async()=>{
    const a=payload(),b=payload();
    const rs=await Promise.all([request("/market/test-orders","POST",a),request("/market/test-orders","POST",b)]);
    expect(rs.map(r=>r.status).sort()).toEqual([200,409]);
    const index=rs.findIndex(r=>r.status===200),order=await rs[index].json();orderId=order.id;
    expect(order.paymentPreference).toBe("cash");
    expect((await(await request(`/market/test-orders/${orderId}`)).json()).paymentPreference).toBe(order.paymentPreference);
    expect(await analytics()).toEqual({orders:1,completed:0,cancelled:0,gross:0});
    expect(order).toMatchObject({platformFee:0,total:125,subtotal:125,isTest:false,pickupAddress:"",events:[{note:"Order placed. Pay the cook in cash at pickup."}]});
    const retry=await(await request("/market/test-orders","POST",index===0?a:b)).json();
    expect(retry.id).toBe(orderId);
    expect((await request("/market/test-orders","POST",{...(index===0?a:b),instructions:"Changed"})).status).toBe(409);
    expect((await db.select().from(dishesTable).where(eq(dishesTable.id,dishId)))[0].quantityAvailable).toBe(1);
    const slots=await(await request(`/market/kitchens/${chefId}/slots`)).json();
    const chosen=slots.find((s:{at:string})=>s.at===order.scheduledAt);
    expect(chosen).toMatchObject({remaining:19,stock:[{dishId,remaining:0}]});
    const otherDate=slots.find((s:{at:string})=>s.at.slice(0,10)!==order.scheduledAt.slice(0,10));
    expect(otherDate).toMatchObject({remaining:20,stock:[{dishId,remaining:1}]});
    expect((await request(`/market/test-orders/${orderId}`,"GET",undefined,stranger)).status).toBe(404);
    expect((await request(`/market/test-orders/${orderId}`,"PATCH",{status:"completed",reason:"",prepMinutes:30},owner)).status).toBe(409);
  });
  it("releases pickup capacity exactly once on cancellation and completes a new order",async()=>{
    expect((await request(`/market/test-orders/${orderId}`,"PATCH",{status:"cancelled",reason:"Test cancellation",prepMinutes:30})).status).toBe(200);
    expect(await analytics()).toEqual({orders:1,completed:0,cancelled:1,gross:0});
    const slots=await(await request(`/market/kitchens/${chefId}/slots`)).json();
    expect(slots[0]).toMatchObject({remaining:20,stock:[{dishId,remaining:1}]});
    expect((await request(`/market/test-orders/${orderId}`,"PATCH",{status:"cancelled",reason:"Again",prepMinutes:30})).status).toBe(409);
    const order=await(await request("/market/test-orders","POST",payload())).json();orderId=order.id;
    for(const status of ["accepted","cooking","ready","completed"]){
      const r=await request(`/market/test-orders/${orderId}`,"PATCH",{status,reason:"Test lifecycle",prepMinutes:25},owner);
      expect(r.status).toBe(200);
      expect((await r.json()).pickupAddress).toBe("Private integration address");
    }
    expect((await db.select().from(dishesTable).where(eq(dishesTable.id,dishId)))[0].quantityAvailable).toBe(1);
    expect(await analytics()).toEqual({orders:2,completed:1,cancelled:1,gross:125});
  });
  it("counts declined orders without including their food value",async()=>{
    const slots=await(await request(`/market/kitchens/${chefId}/slots`)).json();
    const available=slots.find((s:{stock:{remaining:number}[]})=>s.stock[0].remaining>0);
    const r=await request("/market/test-orders","POST",{...payload(),scheduledAt:available.at});
    expect(r.status).toBe(200);
    const order=await r.json();
    expect(await analytics()).toEqual({orders:3,completed:1,cancelled:1,gross:125});
    expect((await request(`/market/test-orders/${order.id}`,"PATCH",{status:"declined",reason:"Unavailable for this test",prepMinutes:30},owner)).status).toBe(200);
    expect(await analytics()).toEqual({orders:3,completed:1,cancelled:2,gross:125});
  });
  it("persists isolated reviews, chef replies, reports and admin moderation",async()=>{
    expect((await request(`/market/test-orders/${orderId}/review`,"POST",{rating:5,comment:"Test feedback"},stranger)).status).toBe(404);
    expect((await request(`/market/test-orders/${orderId}/review`,"POST",{rating:0})).status).toBe(400);
    const r=await(await request(`/market/test-orders/${orderId}/review`,"POST",{rating:5})).json();
    expect(r.rating).toBe(5);
    expect(r.comment).toBe("");
    expect((await request(`/market/test-orders/${orderId}/review`,"POST",{rating:4,comment:"Duplicate"})).status).toBe(409);
    expect((await request(`/market/reviews/${r.id}/reply`,"PUT",{response:"Thank you"},owner)).status).toBe(200);
    expect((await request(`/market/reviews/${r.id}/report`,"POST",{reason:"Review for moderation"},owner)).status).toBe(200);
    expect((await request("/admin/market/reviews")).status).toBe(401);
    expect((await request(`/admin/market/reviews/${r.id}`,"PATCH",{hidden:true,note:"Test moderation"},customer,true)).status).toBe(200);
    expect((await db.select().from(chefsTable).where(eq(chefsTable.id,chefId)))[0].ratingCount).toBe(0);
  });
  it("supports private cases, staff replies and visible history",async()=>{
    const c=await(await request("/market/support","POST",{subject:"Test issue",message:"Please check test order",orderId})).json();
    expect(c.status).toBe("open");
    expect((await request(`/market/support/${c.id}`,"PATCH",{status:"resolved",message:"Unauthorised"},stranger)).status).toBe(404);
    const r=await(await request(`/admin/market/support/${c.id}`,"PATCH",{status:"resolved",message:"Resolved in test"},customer,true)).json();
    expect(r.messages).toHaveLength(2);
    expect(r.status).toBe("resolved");
    expect(await(await request("/market/support","GET",undefined,stranger)).json()).toEqual({items:[],nextCursor:null});
  });
  it('targets the right outbox once per order event, including replay, rejection and cancellation',async()=>{
    const rows=await db.select().from(notificationsTable).where(or(eq(notificationsTable.recipientChefId,chefId),eq(notificationsTable.recipientClerkUserId,customer))).orderBy(notificationsTable.id);
    expect(rows[0].title).toBe(`New order #${rows[0].orderPush?.orderId}`);
    expect(rows[1].body).toBe(`Order #${rows[0].orderPush?.orderId} is waiting for the kitchen to accept.`);
    for (const row of rows) expect(`${row.title} ${row.body}`).not.toMatch(/test order|test #|no real|no payment collected/i);
    const pushes=rows.filter(r=>r.orderPush);
    expect(pushes.map(r=>r.recipientChefId ? 'chef' : 'customer')).toEqual(['chef','chef','chef','customer','customer','customer','chef','customer']);
    expect(pushes[0].orderPush?.title).toBe(`New order #${pushes[0].orderPush?.orderId}`);
    expect(pushes[0].orderPush?.body).toMatch(/^Integration · 1 items · ₹125 · pickup .+ IST$/);
    expect(pushes[1].orderPush?.title).toContain('Customer cancelled');
    expect(pushes.slice(3,6).map(r=>r.orderPush?.title)).toEqual(['Your order is getting prepared.','Your order is ready for pickup.','Order collected. Enjoy!']);
    expect(pushes[7].orderPush).toMatchObject({title:'Order rejected by the kitchen',body:'Unavailable for this test'});
    expect(rows.filter(r=>!r.orderPush).every(r=>r.pushStatus==='none')).toBe(true);
  });
  it('allows a chef to mark accepted orders ready directly without duplicate pushes',async()=>{
    const slots=await(await request(`/market/kitchens/${chefId}/slots`)).json();
    const slot=slots.find((s:{stock:{remaining:number}[]})=>s.stock[0].remaining>0);
    const placed=await request('/market/test-orders','POST',{...payload(),scheduledAt:slot.at});
    expect(placed.status).toBe(200);
    const {id}=await placed.json();
    const patch=(status:string,actor=owner)=>request(`/market/test-orders/${id}`,'PATCH',{status,reason:'',prepMinutes:30},actor);
    expect((await patch('accepted')).status).toBe(200);
    expect((await patch('ready',customer)).status).toBe(409);
    expect((await patch('ready')).status).toBe(200);
    await patch('ready');
    const rows=await db.select().from(notificationsTable).where(eq(notificationsTable.link,`/test-orders/${id}`));
    expect(rows.filter(r=>r.orderPush?.title==='Your order is ready for pickup.')).toHaveLength(1);
  });
  it('counts cash sales without owing a payout and excludes practice records from sales and reviews',async()=>{
    const [completed]=await db.select().from(testOrders).where(eq(testOrders.id,orderId));
    const day=new Date(Date.now()+330*60000).toISOString().slice(0,10);
    const before=await analytics();
    const [archived]=await db.insert(testOrders).values({userId:customer,chefId,status:'completed',requestKey:randomUUID(),requestHash:'archived',
      serviceDate:day,data:{...completed.data,isTest:true,paymentPreference:'upi'}}).returning();
    expect((await request(`/market/test-orders/${archived.id}/review`,'POST',{rating:5})).status).toBe(409);
    expect(await analytics()).toEqual(before);
    const sales=async(path:string)=>await(await request(`/chefs/${chefId}/${path}`,'GET',undefined,owner)).json();
    const summary=await sales('summary'), earnings=await sales('earnings');
    expect(summary).toMatchObject({mealsSold:1,availablePayout:0});
    expect(earnings).toMatchObject({availableBalance:0,recentPayouts:[]});
    // A late-night placement may use tomorrow's first slot. Include a known sale today.
    await db.insert(testOrders).values({userId:customer,chefId,status:'completed',requestKey:randomUUID(),requestHash:'cash',
      serviceDate:day,data:{...completed.data,isTest:false}});
    expect(await sales('summary')).toMatchObject({mealsSold:2,revenueToday:summary.revenueToday+125,availablePayout:0});
    expect(await sales('earnings')).toMatchObject({weeklyTotal:earnings.weeklyTotal+125,monthlyTotal:earnings.monthlyTotal+125,availableBalance:0,recentPayouts:[]});
  });
  it('ignores historical practice portions and leaves archived rows unchanged',async()=>{
    const getSlots=async()=>await(await request(`/market/kitchens/${chefId}/slots`)).json();
    const available=(await getSlots()).find((s:{stock:{remaining:number}[]})=>s.stock[0].remaining>0);
    const [source]=await db.select().from(testOrders).where(eq(testOrders.id,orderId));
    const [old]=await db.insert(testOrders).values({userId:customer,chefId,requestKey:randomUUID(),requestHash:'practice',status:'new',
      serviceDate:new Date(Date.parse(available.at)+330*60000).toISOString().slice(0,10),data:{...source.data,isTest:true,scheduledAt:available.at}}).returning();
    expect((await request(`/market/test-orders/${old.id}`,'PATCH',{status:'accepted',reason:'',prepMinutes:30},owner)).status).toBe(409);
    expect((await getSlots()).find((s:{at:string})=>s.at===available.at)).toEqual(available);
    expect((await request('/market/test-orders','POST',{...payload(),scheduledAt:available.at})).status).toBe(200);
    expect((await db.select().from(testOrders).where(eq(testOrders.id,old.id)))[0]).toEqual(old);
  });
});
