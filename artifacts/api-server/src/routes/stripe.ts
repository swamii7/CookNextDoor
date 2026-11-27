import { Router, type IRouter } from "express";
import { GetStripeConfigResponse } from "@workspace/api-zod";
import { getStripePublishableKey } from "../lib/stripeClient";

const router: IRouter = Router();

router.get("/stripe/config", async (_req, res): Promise<void> => {
  const publishableKey = await getStripePublishableKey();
  res.json(GetStripeConfigResponse.parse({ publishableKey }));
});

export default router;
