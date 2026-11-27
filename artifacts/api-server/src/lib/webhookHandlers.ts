import type Stripe from "stripe";
import { getStripeSync } from "./stripeClient";
import { settleOrderPayment } from "./paymentSettlement";
import { logger } from "./logger";

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        "STRIPE WEBHOOK ERROR: Payload must be a Buffer. " +
          "Received type: " + typeof payload + ". " +
          "This usually means express.json() parsed the body before reaching this handler. " +
          "FIX: Ensure webhook route is registered BEFORE app.use(express.json()).",
      );
    }

    const sync = await getStripeSync();
    // processWebhook verifies the Stripe signature; it throws on invalid
    // signatures, so the payload below is trusted once this succeeds.
    await sync.processWebhook(payload, signature);

    try {
      const event = JSON.parse(payload.toString("utf8")) as Stripe.Event;
      if (event.type === "payment_intent.succeeded") {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        await settleOrderPayment(paymentIntent);
      }
    } catch (err) {
      // Settlement failures must not cause webhook retries to be rejected
      // as signature errors; log and rely on the confirm-payment
      // reconciliation path.
      logger.error({ err }, "Failed to settle order from webhook event");
    }
  }
}
