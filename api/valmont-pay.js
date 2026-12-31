// Vercel serverless function: mint a Valmont-Pay access_code for a Velloura Collection order.
//
// The tenant secret key lives in the Vercel environment variable
// VALMONTPAY_TENANT_SECRET_KEY, never in browser code. Valmont-Pay retired
// unsigned ?amount= URLs, so the only public payment path is
// pay.html?access_code=..., with the amount resolved server-side by the gateway.
// See docs/tenant-integration.md in the Valmont-pay repository.

const DEFAULT_GATEWAY = "https://valmontpay.app";

function json(res, status, body) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

function allowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return (
      host === "vellouracollection.com" ||
      host === "www.vellouracollection.com" ||
      host.endsWith(".vercel.app") ||
      host === "localhost" ||
      host === "127.0.0.1"
    );
  } catch (err) {
    return false;
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { ok: false, error: "Method not allowed." });
  }
  if (!allowedOrigin(req)) {
    return json(res, 403, { ok: false, error: "Order origin not allowed." });
  }

  const gateway = (process.env.VALMONTPAY_API_BASE || DEFAULT_GATEWAY).replace(/\/$/, "");
  const secret = process.env.VALMONTPAY_TENANT_SECRET_KEY || "";
  if (!secret) {
    return json(res, 503, {
      ok: false,
      error: "Online payment is not enabled yet. Please confirm your order on WhatsApp."
    });
  }

  let body = {};
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  } catch (err) {
    return json(res, 400, { ok: false, error: "Invalid request." });
  }

  const orderCode = String(body.order_code || "").trim();
  const amount = Number(body.amount);
  const email = String(body.email || "").trim().toLowerCase();
  const phone = String(body.phone || "").trim();

  if (!/^VEL-[A-Za-z0-9-]{1,32}$/.test(orderCode)) {
    return json(res, 400, { ok: false, error: "Invalid order number." });
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
    return json(res, 400, { ok: false, error: "Invalid order amount." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json(res, 400, {
      ok: false,
      error: "A valid email is required for your payment receipt."
    });
  }

  // Valmont-Pay requires a unique reference per tenant; Velloura Collection's short
  // VEL-#### codes can repeat across days, so append a timestamp.
  const reference = `${orderCode}-${Date.now().toString(36).toUpperCase()}`;
  const payload = {
    amount: Number(amount.toFixed(2)),
    currency: "GHS",
    email,
    phone,
    reference
  };
  const callbackUrl = process.env.VALMONTPAY_CALLBACK_URL || "";
  if (callbackUrl) payload.callback_url = callbackUrl;

  try {
    const response = await fetch(`${gateway}/api/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    const payUrl = data && data.data && data.data.pay_url;
    if (
      !response.ok ||
      !data ||
      data.status !== true ||
      typeof payUrl !== "string" ||
      !payUrl.startsWith(`${gateway}/pay.html?access_code=`)
    ) {
      console.error("Valmont-Pay init failed:", response.status, (data && data.message) || data);
      return json(res, 502, {
        ok: false,
        error: "We could not start online payment. Please confirm your order on WhatsApp."
      });
    }
    return json(res, 200, {
      ok: true,
      pay_url: payUrl,
      reference: (data.data && data.data.reference) || reference
    });
  } catch (err) {
    console.error("Valmont-Pay request failed:", err && err.message ? err.message : err);
    return json(res, 502, {
      ok: false,
      error: "We could not reach the payment service. Please try again or confirm on WhatsApp."
    });
  }
};
