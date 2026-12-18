import { Router, type ErrorRequestHandler } from "express";
import { getAuth } from "../lib/test-auth";
import { kitchenRouter } from "./market-kitchens";
import { tiffinPublicRouter, tiffinRouter } from "./market-tiffin";
import accountRouter from "./market-account";
import deleteAccountRouter from "./market-delete-account";
import ordersRouter from "./market-orders";
import analyticsRouter from "./market-analytics";
import { supportRouter, adminMarketRouter } from "./market-support";
import { publicReviewsRouter } from "./market-public-reviews";
import { MarketError } from "../lib/test-marketplace";
import { MarketLimitError, consumeWriteLimit } from "../lib/market-limits";
import { db } from "@workspace/db";
const router=Router();
router.use((_req,res,next)=>{res.setHeader("Cache-Control","no-store");next();});
router.use("/market/kitchens",tiffinPublicRouter,kitchenRouter);
router.use("/market/public-reviews",publicReviewsRouter);
router.use("/admin/market",adminMarketRouter);
router.use("/market",(req,res,next)=>{
  if(!getAuth(req).userId){res.status(401).json({error:"Please sign in."});return;}
  next();
},async(req,_res,next)=>{
  // Separate committed attempt budget also bounds invalid/unauthorized writes.
  // Successful operation quotas below are transactional; ordinary retries remain cheap.
  if(["POST","PATCH","PUT"].includes(req.method)&&/^\/(test-orders|support|reviews|tiffin-subscriptions|chef\/tiffin-plans)(\/|$)/.test(req.path)){
    await db.transaction(tx=>consumeWriteLimit(tx,getAuth(req).userId!,"attempts"));
  }
  next();
},tiffinRouter,accountRouter,deleteAccountRouter,ordersRouter,supportRouter,analyticsRouter);
const errors:ErrorRequestHandler=(err,req,res,next)=>{
  if(err instanceof MarketLimitError){res.setHeader("Retry-After",err.retryAfter);res.status(429).json({error:err.message,retryAfter:err.retryAfter});return;}
  if(err instanceof MarketError){res.status(err.status).json({error:err.message});return;}
  if(res.headersSent){next(err);return;}
  req.log?.error({err},"Marketplace request failed");
  res.status(500).json({error:"We couldn't save or load this information. Please try again."});
};
router.use(errors);
export default router;
