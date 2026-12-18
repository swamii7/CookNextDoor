import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { createHash, randomUUID } from "node:crypto";
import { eq, inArray, like, sql } from "drizzle-orm";
import { db, chefsTable, testOrders, supportCases, marketReviews, marketFavorites, marketWriteLimits, type TestOrderData } from "@workspace/db";
import { consumeWriteLimit } from "../lib/market-limits";
vi.mock("@clerk/express",()=>({getAuth:(req:express.Request)=>({userId:req.headers["x-test-user"]??null})}));
vi.mock("../middleware/admin-auth",()=>({requireAdminAuth:(_req:express.Request,_res:express.Response,next:express.NextFunction)=>next()}));
import router from "./marketplace";

describe.skipIf(!process.env.DATABASE_URL)("bounded marketplace history (10,000 synthetic orders)",()=>{
  const user=`scale-${randomUUID()}`,owner=`${user}-chef`,stranger=`${user}-other`;
  let chefId:number,server:Server,second:Server,base:string,base2:string,firstOrder:number;
  const payload={cashAtPickupConfirmed:true,paymentPreference:"cash",requestKey:randomUUID(),chefId:0,items:[{dishId:1,quantity:1,expectedPrice:125}],scheduledAt:"2026-01-01T06:30:00.000Z",name:"Synthetic Customer",phone:"9876543210",instructions:"",lat:19.076,lng:72.8777};
  const request=(path:string,actor=user,body?:unknown,target=base)=>fetch(`${target}${path}`,{method:body?"POST":"GET",headers:{"Content-Type":"application/json","x-test-user":actor},...(body?{body:JSON.stringify(body)}:{})});
  beforeAll(async()=>{
    [ {id:chefId} ]=await db.insert(chefsTable).values({name:"Synthetic scale kitchen",clerkUserId:owner,status:"approved"}).returning({id:chefsTable.id});
    payload.chefId=chefId;
    const data:TestOrderData={chefName:"Synthetic",kitchenName:"Synthetic",customerName:"Synthetic Customer",phone:"+919876543210",scheduledAt:payload.scheduledAt,
      placedAt:payload.scheduledAt,items:[{dishId:1,name:"Synthetic thali",image:"",quantity:2,unitPrice:125}],instructions:"",
      subtotal:250,platformFee:2,total:252,prepMinutes:30,events:[],pickupArea:"Mumbai",pickupAddress:"",pickupLat:null,pickupLng:null,isTest:false};
    await db.execute(sql`insert into market_test_orders(user_id,chef_id,request_key,request_hash,status,service_date,data)
      select ${user},${chefId},${user}||'-'||g,'synthetic',case when g%2=0 then 'completed' else 'cancelled' end,
      '2026-01-01',${JSON.stringify(data)}::jsonb from generate_series(1,10000) g`);
    const [first]=await db.select({id:testOrders.id}).from(testOrders).where(eq(testOrders.chefId,chefId)).limit(1);firstOrder=first.id;
    await db.execute(sql`insert into market_support_cases(user_id,subject,status,messages,created_at)
      select ${user},'Synthetic case','open','[]'::jsonb,'2026-01-01' from generate_series(1,1000)`);
    await db.execute(sql`insert into market_test_reviews(order_id,user_id,chef_id,data)
      select id,${user},${chefId},'{"customerName":"Synthetic","rating":5,"comment":"Synthetic review","response":"","hidden":false,"reportReason":"","createdAt":"2026-01-01","audit":[]}'::jsonb
      from market_test_orders where chef_id=${chefId} order by id limit 1000`);
    await db.execute(sql`insert into market_favorites(user_id,dish_id) select ${user},g from generate_series(1,200) g`);
    await db.insert(testOrders).values({userId:stranger,chefId,requestKey:payload.requestKey,requestHash:createHash("sha256").update(JSON.stringify(payload)).digest("hex"),
      status:"cancelled",serviceDate:"2026-01-02",data});
    await db.execute(sql`analyze market_test_orders`);
    await db.execute(sql`analyze market_support_cases`);
    await db.execute(sql`analyze market_test_reviews`);
    const app=express();app.use(express.json(),router);
    const listen=async()=>{const s=app.listen(0,"127.0.0.1");await new Promise<void>(resolve=>s.once("listening",resolve));const a=s.address();if(!a||typeof a==="string")throw Error("No port");return {s,url:`http://127.0.0.1:${a.port}`};};
    const a=await listen(),b=await listen();server=a.s;second=b.s;base=a.url;base2=b.url;
  },30_000);
  afterAll(async()=>{
    for(const s of [server,second])if(s)await new Promise<void>(r=>s.close(()=>r()));
    for(const t of [marketReviews,supportCases,marketFavorites,testOrders])await db.delete(t).where(inArray(t.userId,[user,stranger]));
    for(const actor of [user,owner,stranger])await db.delete(marketWriteLimits).where(like(marketWriteLimits.key,`%:${createHash("sha256").update(actor).digest("hex")}`));
    if(chefId)await db.delete(chefsTable).where(eq(chefsTable.id,chefId));
  });
  it("returns bounded pages without overlap and never trusts a cursor as ownership",async()=>{
    for(const path of ["test-orders","support","reviews","favorites"]){
      const a=await(await request(`/market/${path}?limit=25`)).json();
      expect(a.items).toHaveLength(25);expect(a.nextCursor).toBeTruthy();
      const b=await(await request(`/market/${path}?limit=25&cursor=${a.nextCursor}`)).json();
      expect(b.items).toHaveLength(25);
      const ids=new Set(a.items.map((r:any)=>r.id??r.dishId));
      expect(b.items.every((r:any)=>!ids.has(r.id??r.dishId))).toBe(true);
      const alien=await(await request(`/market/${path}?cursor=${a.nextCursor}`,stranger)).json();
      expect(alien.items).toHaveLength(0);
      expect((await request(`/market/${path}?limit=51`)).status).toBe(400);
      expect((await request(`/market/${path}?cursor=1.5`)).status).toBe(400);
    }
    expect((await request("/market/test-orders?role=chef",stranger)).status).toBe(403);
    const chef=await(await request("/market/test-orders?role=chef",owner)).json();
    expect(chef.items).toHaveLength(25);
    expect((await request("/market/test-orders?role=invalid")).status).toBe(400);
    const oldReview=await(await request(`/market/reviews?orderId=${firstOrder}`)).json();
    expect(oldReview.items).toHaveLength(1);
    const favorite=await(await request("/market/favorites?dishId=1")).json();
    expect(favorite.items).toEqual([{dishId:1}]);
    const membership=await(await request("/market/favorites?dishIds=1,2,99999")).json();
    expect(membership.items.map((f:{dishId:number})=>f.dishId).sort()).toEqual([1,2]);
    expect((await(await request("/market/favorites?dishIds=1,2",stranger)).json()).items).toEqual([]);
  });
  it("aggregates the entire filtered ledger rather than the current page",async()=>{
    const response=await request("/market/test-analytics?from=2026-01-01&to=2026-01-01",owner);
    expect(response.status).toBe(200);
    const result=await response.json();
    expect(result.days).toEqual([{date:"2026-01-01",orders:10000,completed:5000,cancelled:5000,gross:1250000,fees:10000}]);
    expect(result.top).toEqual([{name:"Synthetic thali",qty:10000,value:1250000}]);
    expect((await request("/market/test-analytics?from=2026-01-01&to=2026-01-01",stranger)).status).toBe(403);
    expect((await request("/market/test-analytics?from=2026-02-30&to=2026-03-01",owner)).status).toBe(400);
    expect((await request("/market/test-analytics?from=2025-01-01&to=2026-12-31",owner)).status).toBe(400);
  });
  it("uses range indexes and only emits 26 rows from each history query",async()=>{
    for(const [table,column,actor,index] of [
      ["market_test_orders","user_id",user,"test_orders_customer_page"],
      ["market_test_orders","chef_id",chefId,"test_orders_chef_page"],
      ["market_support_cases","user_id",user,"support_case_page"],
      ["market_test_reviews","user_id",user,"market_reviews_customer_page"],
      ["market_test_reviews","chef_id",chefId,"market_reviews_chef_page"],
    ] as const){
      const result=await db.execute(sql`explain (analyze,buffers,format json) select * from ${sql.identifier(table)}
        where ${sql.identifier(column)}=${actor} and id<2147483647 order by id desc limit 26`);
      const plan=result.rows[0]["QUERY PLAN"] as any;
      expect(plan[0].Plan["Actual Rows"]).toBe(26);
      // A dominant owner may use the primary key backwards instead. Do not force
      // a planner choice: assert bounded index work and verify the owner index exists.
      const scan=plan[0].Plan.Plans[0];
      expect(scan["Node Type"]).toBe("Index Scan");
      expect(scan["Rows Removed by Filter"]??0).toBeLessThan(30);
      const indexes=await db.execute(sql`select indexname from pg_indexes where indexname=${index}`);
      expect(indexes.rows).toHaveLength(1);
    }
    const emptyStatus=await db.execute(sql`explain (analyze,buffers,format json) select * from market_test_orders
      where chef_id=${chefId} and status='new' and id<2147483647 order by id desc limit 26`);
    expect(JSON.stringify(emptyStatus.rows)).toContain("test_orders_chef_status_page");
    expect((emptyStatus.rows[0]["QUERY PLAN"] as any)[0].Plan["Actual Rows"]).toBe(0);
  });
  it("batches kitchen availability and enforces the 50-ID request boundary",async()=>{
    const result=await(await request(`/market/kitchens?ids=${chefId},${chefId},2147483647`)).json();
    expect(result).toHaveLength(1);expect(result[0].chefId).toBe(chefId);
    expect((await request(`/market/kitchens?ids=${Array.from({length:51},(_,i)=>i+1).join(",")}`)).status).toBe(400);
  });
  it("shares atomic burst quotas across two servers and supplies Retry-After",{timeout:15000},async()=>{
    // Keep the race away from a minute boundary.
    const time=await db.execute(sql`select extract(epoch from clock_timestamp())::bigint as seconds`);
    if(Number(time.rows[0].seconds)%60>55)await new Promise(r=>setTimeout(r,6000));
    const responses=await Promise.all(Array.from({length:8},(_,i)=>request("/market/support",stranger,{subject:"Synthetic quota test",message:"Synthetic support request",orderId:null},i%2?base:base2)));
    expect(responses.filter(r=>r.status===200)).toHaveLength(5);
    expect(responses.filter(r=>r.status===429)).toHaveLength(3);
    const blocked=responses.find(r=>r.status===429)!;
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await blocked.json()).error).toContain("try again");
    expect((await request("/market/support",user,{subject:"Other user",message:"Normal activity",orderId:null})).status).toBe(200);
  });
  it("enforces daily quotas but exempts existing order idempotency retries",async()=>{
    const key=`order:${createHash("sha256").update(stranger).digest("hex")}`;
    await db.execute(sql`insert into market_write_limits(key,minute,minute_count,day,day_count)
      values(${key},floor(extract(epoch from clock_timestamp())/60),6,floor(extract(epoch from clock_timestamp())/86400),50)
      on conflict(key) do update set minute=excluded.minute,minute_count=6,day=excluded.day,day_count=50`);
    expect((await request("/market/test-orders",stranger,payload)).status).toBe(200);
    const denied=await request("/market/test-orders",stranger,{...payload,requestKey:randomUUID()});
    expect(denied.status).toBe(429);
    expect(Number(denied.headers.get("Retry-After"))).toBeGreaterThan(0);
    await db.update(marketWriteLimits).set({minute:0,day:0}).where(eq(marketWriteLimits.key,key));
    await expect(db.transaction(tx=>consumeWriteLimit(tx,stranger,"order"))).resolves.toBeUndefined();
    const [reset]=await db.select().from(marketWriteLimits).where(eq(marketWriteLimits.key,key));
    expect(reset.dayCount).toBe(1);
  });
});
