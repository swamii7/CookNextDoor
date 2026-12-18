import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { clerkMiddleware } from "@clerk/express";
import { allowedTestOrigins, testSessionMiddleware } from "./lib/test-auth";
import testAuthRouter from "./routes/test-auth";
import router from "./routes";
import { logger } from "./lib/logger";
import { WebhookHandlers } from "./lib/webhookHandlers";

const app: Express = express();

// Stripe webhook must be registered BEFORE express.json() -- it needs the raw Buffer.
app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.headers["stripe-signature"];

    if (!signature) {
      res.status(400).json({ error: "Missing stripe-signature" });
      return;
    }

    try {
      const sig = Array.isArray(signature) ? signature[0] : signature;

      if (!Buffer.isBuffer(req.body)) {
        logger.error(
          "STRIPE WEBHOOK ERROR: req.body is not a Buffer. " +
            "Ensure this route is registered BEFORE app.use(express.json()).",
        );
        res.status(500).json({ error: "Webhook processing error" });
        return;
      }

      await WebhookHandlers.processWebhook(req.body as Buffer, sig);
      res.status(200).json({ received: true });
    } catch (error) {
      logger.error({ err: error }, "Stripe webhook error");
      res.status(400).json({ error: "Webhook processing error" });
    }
  },
);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

const chefOrigins = [
  "https://cooknextdoorbusiness.replit.app",
  "https://partner.cooknextdoor.ai",
  ...(process.env.CHEF_APP_ORIGINS ?? "").split(",").map(s => s.trim().replace(/\/$/, "")).filter(Boolean),
];
// cors reflects requested headers (including Authorization) on allowed preflights.
app.use(cors({ credentials: true, origin: [...allowedTestOrigins(), ...chefOrigins] }));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const LIVE_CLERK_PUBLISHABLE_KEY = "pk_live_Y2xlcmsuY29va25leHRkb29yLmFpJA";
const production = process.env.REPLIT_DEPLOYMENT === "1" || process.env.NODE_ENV === "production";
const publishableKey = process.env.CLERK_LIVE_PUBLISHABLE_KEY ||
  (production ? LIVE_CLERK_PUBLISHABLE_KEY : process.env.CLERK_PUBLISHABLE_KEY || "");
if (publishableKey && process.env.CLERK_SECRET_KEY) app.use(
  clerkMiddleware({
    publishableKey,
    secretKey: process.env.CLERK_SECRET_KEY,
  }),
);

app.use(testSessionMiddleware);
app.use("/api", testAuthRouter);
app.use("/api", router);

export default app;
