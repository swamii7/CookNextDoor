import { startPushSweep } from "./lib/pushSender";
import { startWelcomeEmailSweep } from "./lib/welcomeEmail";
import { runMigrations } from "stripe-replit-sync";
import app from "./app";
import { logger } from "./lib/logger";
import { startChefPreregSheetSync } from "./lib/chefPreregSheet";
import { seedMumbaiPreview } from "./lib/mumbaiPreview";
import { getStripeSync } from "./lib/stripeClient";
import { startAbandonedOrderSweep } from "./lib/abandonedOrders";
import { startRefundSweep } from "./lib/orderRefunds";
import { scrubStoredCommunityCoordinates } from "./routes/community";
import { startAvailabilityAlertSweep } from "./lib/availability-alerts";

const STRIPE_INIT_BASE_RETRY_MS = 15_000;
const STRIPE_INIT_MAX_RETRY_MS = 5 * 60_000;

async function initStripe() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL environment variable is required for Stripe integration. " +
        "Please create a PostgreSQL database first.",
    );
  }

  logger.info("Initializing Stripe schema...");
  await runMigrations({ databaseUrl });
  logger.info("Stripe schema ready");

  const stripeSync = await getStripeSync();

  logger.info("Setting up managed Stripe webhook...");
  const webhookBaseUrl = `https://${process.env.REPLIT_DOMAINS?.split(",")[0]}`;
  const webhookResult = await stripeSync.findOrCreateManagedWebhook(
    `${webhookBaseUrl}/api/stripe/webhook`,
  );
  logger.info({ url: webhookResult?.url ?? "setup complete" }, "Stripe webhook configured");

  stripeSync
    .syncBackfill()
    .then(() => logger.info("Stripe data synced"))
    .catch((err) => logger.error({ err }, "Error syncing Stripe data"));
}

/**
 * Runs Stripe initialization in the background so a slow or failed init
 * never blocks the HTTP port from opening (deployment health checks
 * require the port to open promptly). Retries on failure.
 */
function initStripeInBackground(attempt = 1) {
  initStripe().catch((err) => {
    const backoff = Math.min(
      STRIPE_INIT_BASE_RETRY_MS * 2 ** (attempt - 1),
      STRIPE_INIT_MAX_RETRY_MS,
    );
    const delay = Math.round(backoff * (0.5 + Math.random()));
    logger.error(
      { err, attempt },
      `Stripe initialization failed; retrying in ${Math.round(delay / 1000)}s`,
    );
    setTimeout(() => initStripeInBackground(attempt + 1), delay);
  });
}

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  startChefPreregSheetSync();

  seedMumbaiPreview().catch((err) =>
    logger.error({ err }, "Failed to prepare Mumbai demo catalogue"),
  );

  scrubStoredCommunityCoordinates()
    .then((updatedCount) => {
      if (updatedCount > 0) {
        logger.info(
          { updatedCount },
          "Removed precise coordinates from stored community posts",
        );
      }
    })
    .catch((err) =>
      logger.error({ err }, "Failed to scrub stored community coordinates"),
    );

  initStripeInBackground();
  startAbandonedOrderSweep();
  startRefundSweep();
  startPushSweep();
  startWelcomeEmailSweep();
  startAvailabilityAlertSweep();
});
