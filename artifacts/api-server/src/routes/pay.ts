import { Router, type IRouter } from "express";

const router: IRouter = Router();

/**
 * Minimal hosted payment page for the mobile app.
 *
 * The Expo app can't run Stripe's native SDK inside Expo Go, so it opens
 * this page in a WebView. It mounts the Stripe Payment Element with the
 * client secret passed in the query string and posts a message back to the
 * app when the payment succeeds.
 *
 * Query params:
 *   cs — Stripe PaymentIntent client secret
 *   pk — Stripe publishable key
 *   total — display total (e.g. "24.50")
 */
router.get("/pay", (req, res) => {
  const cs = typeof req.query.cs === "string" ? req.query.cs : "";
  const pk = typeof req.query.pk === "string" ? req.query.pk : "";
  const total = typeof req.query.total === "string" ? req.query.total : "";

  // Strict validation — these values are embedded in an HTML page, so only
  // accept the exact Stripe formats to rule out script injection.
  const csOk = /^pi_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/.test(cs);
  const pkOk = /^pk_(test|live)_[A-Za-z0-9]+$/.test(pk);
  const totalOk = total === "" || /^\d{1,7}(\.\d{1,2})?$/.test(total);
  if (!csOk || !pkOk || !totalOk) {
    res.status(400).send("Invalid payment parameters");
    return;
  }

  // Escape <, >, and line separators so the JSON can never break out of the
  // inline <script> context.
  const config = JSON.stringify({ cs, pk, total })
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

  res
    .status(200)
    .type("html")
    .send(`<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<title>Payment</title>
<script src="https://js.stripe.com/v3/"></script>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, system-ui, sans-serif; background: #FBF7F2; color: #2A2420; }
  .wrap { padding: 16px; padding-bottom: 120px; }
  .card { background: #fff; border: 1px solid #EDE5DB; border-radius: 16px; padding: 16px; }
  .footer { position: fixed; left: 0; right: 0; bottom: 0; background: #fff; border-top: 1px solid #EDE5DB; padding: 14px 16px calc(14px + env(safe-area-inset-bottom)); }
  button { width: 100%; padding: 15px; border: 0; border-radius: 14px; background: #B23A2E; color: #fff; font-size: 16px; font-weight: 700; }
  button:disabled { opacity: 0.5; }
  .err { color: #C0392B; font-size: 13px; margin: 12px 4px 0; }
  .note { text-align: center; color: #8A7F74; font-size: 12px; margin-top: 12px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card"><div id="payment-element"></div></div>
  <div class="err" id="error"></div>
  <div class="note">Payments are securely processed by Stripe</div>
</div>
<div class="footer"><button id="pay" disabled>Loading…</button></div>
<script>
  var CONFIG = ${config};
  function notify(payload) {
    var msg = JSON.stringify(payload);
    if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(msg); }
    if (window.parent && window.parent !== window) { window.parent.postMessage(msg, "*"); }
  }
  var stripe = Stripe(CONFIG.pk);
  var elements = stripe.elements({
    clientSecret: CONFIG.cs,
    appearance: { theme: "stripe", variables: { colorPrimary: "#B23A2E", borderRadius: "12px" } }
  });
  var paymentElement = elements.create("payment");
  var btn = document.getElementById("pay");
  var errEl = document.getElementById("error");
  paymentElement.mount("#payment-element");
  paymentElement.on("ready", function () {
    btn.disabled = false;
    btn.textContent = CONFIG.total ? "Pay $" + CONFIG.total : "Pay now";
  });
  btn.addEventListener("click", function () {
    btn.disabled = true;
    btn.textContent = "Processing…";
    errEl.textContent = "";
    stripe.confirmPayment({
      elements: elements,
      confirmParams: { return_url: window.location.href },
      redirect: "if_required"
    }).then(function (result) {
      if (result.error) {
        errEl.textContent = result.error.message || "Payment failed. Please try again.";
        btn.disabled = false;
        btn.textContent = CONFIG.total ? "Pay $" + CONFIG.total : "Pay now";
        return;
      }
      btn.textContent = "Paid ✓";
      notify({ type: "payment_success" });
    });
  });
  // Handle bank-redirect returns (page reloads with the PI secret in the URL)
  var params = new URLSearchParams(window.location.search);
  var returnedSecret = params.get("payment_intent_client_secret");
  if (returnedSecret) {
    stripe.retrievePaymentIntent(returnedSecret).then(function (r) {
      if (r.paymentIntent && (r.paymentIntent.status === "succeeded" || r.paymentIntent.status === "processing")) {
        notify({ type: "payment_success" });
      }
    });
  }
</script>
</body>
</html>`);
});

export default router;
