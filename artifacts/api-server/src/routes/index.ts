import { Router, type IRouter } from "express";
import fssaiRouter from "./fssai";
import healthRouter from "./health";
import dishesRouter from "./dishes";
import chefsRouter from "./chefs";
import ordersRouter from "./orders";
import chefAuthRouter from "./chef-auth";
import geoRouter from "./geo";
import communityRouter from "./community";
import stripeRouter from "./stripe";
import notificationsRouter from "./notifications";
import doordashRouter from "./doordash";
import payRouter from "./pay";
import storageRouter from "./storage";
import availabilityAlertsRouter from "./availability-alerts";
import marketplaceRouter from "./marketplace";
import mobileSmsRouter from "./mobile-sms";

const router: IRouter = Router();

router.use(healthRouter);
router.use(mobileSmsRouter);
router.use(marketplaceRouter);
router.use(chefAuthRouter);
router.use(dishesRouter);
router.use(chefsRouter);
router.use(ordersRouter);
router.use(geoRouter);
router.use(communityRouter);
router.use(stripeRouter);
router.use(notificationsRouter);
router.use(doordashRouter);
router.use(payRouter);
router.use(storageRouter);
router.use(availabilityAlertsRouter);

router.use(fssaiRouter);
export default router;
