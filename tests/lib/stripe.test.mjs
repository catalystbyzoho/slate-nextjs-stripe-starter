import test from "node:test";
import assert from "node:assert/strict";
import {
  buildStripeLineItems,
  buildStripeShippingOptions,
  buildUpdatedReceiptCookieValue,
  getAppBaseUrl,
  getStripeCredentials,
  getStripeWebhookSecret,
  handleStripeRouteError,
  hasValidReceiptCookieAccess,
  parseJsonObjectBody,
  readBoundedTextBody,
  toPublicReceiptOrder,
  validateCheckoutOrderPayload,
} from "../../src/lib/stripe.js";
import { calculateAuthoritativeCart } from "../../src/lib/pricing.js";

function withStripeEnv(overrides, fn) {
  const prevSecret = process.env.STRIPE_SECRET_KEY;
  const prevWebhook = process.env.STRIPE_WEBHOOK_SECRET;
  const prevBaseUrl = process.env.APP_BASE_URL;

  try {
    if (overrides.STRIPE_SECRET_KEY === undefined) {
      delete process.env.STRIPE_SECRET_KEY;
    } else {
      process.env.STRIPE_SECRET_KEY = overrides.STRIPE_SECRET_KEY;
    }

    if (overrides.STRIPE_WEBHOOK_SECRET === undefined) {
      delete process.env.STRIPE_WEBHOOK_SECRET;
    } else {
      process.env.STRIPE_WEBHOOK_SECRET = overrides.STRIPE_WEBHOOK_SECRET;
    }

    if (overrides.APP_BASE_URL === undefined) {
      delete process.env.APP_BASE_URL;
    } else {
      process.env.APP_BASE_URL = overrides.APP_BASE_URL;
    }

    return fn();
  } finally {
    if (prevSecret === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = prevSecret;

    if (prevWebhook === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
    else process.env.STRIPE_WEBHOOK_SECRET = prevWebhook;

    if (prevBaseUrl === undefined) delete process.env.APP_BASE_URL;
    else process.env.APP_BASE_URL = prevBaseUrl;
  }
}

test("getStripeCredentials and getStripeWebhookSecret reject missing and placeholder credentials with 503", () => {
  withStripeEnv({}, () => {
    assert.throws(() => getStripeCredentials(), (err) => err.statusCode === 503);
    assert.throws(() => getStripeWebhookSecret(), (err) => err.statusCode === 503);
  });

  withStripeEnv(
    {
      STRIPE_SECRET_KEY: "sk_test_your_secret_key_here",
      STRIPE_WEBHOOK_SECRET: "whsec_your_webhook_secret_here",
    },
    () => {
      assert.throws(() => getStripeCredentials(), (err) => err.statusCode === 503);
      assert.throws(() => getStripeWebhookSecret(), (err) => err.statusCode === 503);
    }
  );

  withStripeEnv(
    {
      STRIPE_SECRET_KEY: "sk_test_valid_123",
      STRIPE_WEBHOOK_SECRET: "whsec_valid_123",
    },
    () => {
      assert.deepEqual(getStripeCredentials(), { secretKey: "sk_test_valid_123" });
      assert.equal(getStripeWebhookSecret(), "whsec_valid_123");
    }
  );
});

test("getAppBaseUrl requires configured origin, ignores host headers, and enforces HTTPS in production", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  try {
    withStripeEnv({ APP_BASE_URL: "https://shop.example.com/path" }, () => {
      assert.equal(getAppBaseUrl(), "https://shop.example.com");
    });

    process.env.NODE_ENV = "development";
    withStripeEnv({}, () => {
      assert.equal(getAppBaseUrl(), "http://localhost:3000");

      // Local dev uses loopback host/origin so dynamic ports (e.g. :3003) work
      const localReq = new Request("http://localhost:3003/api/stripe/create-checkout-session", {
        headers: { host: "localhost:3003" },
      });
      assert.equal(getAppBaseUrl(localReq), "http://localhost:3003");

      // Non-local host headers are still ignored even in development
      const untrustedReq = new Request("http://evil.example.com/api/stripe/create-checkout-session", {
        headers: { host: "evil.example.com", "x-forwarded-host": "evil.example.com" },
      });
      assert.equal(getAppBaseUrl(untrustedReq), "http://localhost:3000");
    });

    process.env.NODE_ENV = "production";
    withStripeEnv({}, () => {
      const prodReq = new Request("https://evil.example.com/api/stripe/create-checkout-session", {
        headers: { host: "localhost:3003" },
      });
      assert.throws(() => getAppBaseUrl(prodReq), { statusCode: 503 });
    });
    withStripeEnv({ APP_BASE_URL: "http://shop.example.com" }, () => {
      assert.throws(() => getAppBaseUrl(), { statusCode: 503 });
    });
    withStripeEnv({ APP_BASE_URL: "https://shop.example.com" }, () => {
      assert.equal(getAppBaseUrl(), "https://shop.example.com");
    });
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
  }
});

test("toPublicReceiptOrder strips internal fields and sensitive customer PII", () => {
  const projected = toPublicReceiptOrder({
    id: "ord_cs_1",
    orderNumber: "ORD-ABC123",
    stripeSessionId: "cs_1",
    stripePaymentIntentId: "pi_1",
    status: "paid",
    verifiedVia: "webhook",
    currencyCode: "INR",
    subtotalAmount: 5499,
    shippingAmount: 0,
    totalAmount: 5499,
    items: [
      {
        variantId: "var_1",
        handle: "riser",
        title: "Walnut Riser",
        variantTitle: "Standard",
        quantity: 1,
        lineTotal: 5499,
        image: { url: "/images/products/walnut-monitor-stand.svg", altText: "Riser" },
      },
    ],
    customer: {
      fullName: "Aarav Sharma",
      email: "aarav@example.com",
      phone: "9876543210",
      addressLine1: "42 Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560038",
      notes: "Leave at door",
    },
  });

  assert.equal(projected.verifiedVia, undefined);
  assert.equal(projected.stripeSessionId, undefined);
  assert.equal(projected.stripePaymentIntentId, undefined);
  assert.equal(projected.orderNumber, "ORD-ABC123");
  assert.equal("customer" in projected, false);
});

test("buildStripeLineItems and buildStripeShippingOptions use authoritative server pricing in paise", () => {
  const customCatalog = [
    {
      id: "prod_low",
      handle: "low-price-item",
      title: "Low Price Item",
      availableForSale: true,
      variants: [
        {
          id: "var_low_500",
          title: "Default",
          availableForSale: true,
          price: { amount: "500", currencyCode: "INR" },
        },
      ],
    },
  ];
  const belowThreshold = calculateAuthoritativeCart(
    [{ variantId: "var_low_500", quantity: 1 }],
    customCatalog
  );
  assert.equal(belowThreshold.ok, true);

  const lineItems = buildStripeLineItems(belowThreshold);
  assert.equal(lineItems.length, 1);
  assert.equal(lineItems[0].price_data.currency, "inr");
  assert.equal(lineItems[0].price_data.unit_amount, 50000);
  assert.equal(lineItems[0].quantity, 1);

  const shippingOptions = buildStripeShippingOptions(belowThreshold);
  assert.equal(shippingOptions[0].shipping_rate_data.fixed_amount.amount, 9900);

  const aboveThreshold = calculateAuthoritativeCart([
    { variantId: "var_riser_standard", quantity: 1 }, // 5499 INR (>= 999)
  ]);
  const freeShipping = buildStripeShippingOptions(aboveThreshold);
  assert.equal(freeShipping[0].shipping_rate_data.fixed_amount.amount, 0);
  assert.equal(
    freeShipping[0].shipping_rate_data.display_name,
    "Free Standard Shipping"
  );
});

test("receipt access cookies validate entries, tampering, and bounds", () => {
  withStripeEnv({ STRIPE_SECRET_KEY: "sk_test_cookie_secret" }, () => {
    let cookieVal = "";
    for (let i = 0; i < 12; i += 1) {
      cookieVal = buildUpdatedReceiptCookieValue(cookieVal, {
        orderId: `ord_cs_${i}`,
        stripeSessionId: `cs_test_${i}`,
      });
    }

    assert.equal(hasValidReceiptCookieAccess(cookieVal, "ord_cs_11"), true);
    assert.equal(hasValidReceiptCookieAccess(cookieVal, "cs_test_11"), true);
    // Bounded to 10 entries, so 0 and 1 are evicted
    assert.equal(hasValidReceiptCookieAccess(cookieVal, "ord_cs_0"), false);

    // Tampered cookie is rejected
    const parsed = JSON.parse(cookieVal);
    parsed[0].id = "ord_tampered";
    assert.equal(
      hasValidReceiptCookieAccess(JSON.stringify(parsed), "ord_tampered"),
      false
    );
  });
});

test("parseJsonObjectBody, readBoundedTextBody, validateCheckoutOrderPayload, and handleStripeRouteError guard inputs", async () => {
  const invalidJsonReq = new Request("http://localhost:3000/api/test", {
    method: "POST",
    body: "{bad",
  });
  const badJson = await parseJsonObjectBody(invalidJsonReq);
  assert.equal(badJson.ok, false);
  assert.equal(badJson.response.status, 400);

  const arrayReq = new Request("http://localhost:3000/api/test", {
    method: "POST",
    body: JSON.stringify([1, 2, 3]),
  });
  const badArray = await parseJsonObjectBody(arrayReq);
  assert.equal(badArray.ok, false);
  assert.equal(badArray.response.status, 400);

  const oversizedReq = new Request("http://localhost:3000/api/test", {
    method: "POST",
    body: "x".repeat(200),
  });
  const tooLarge = await readBoundedTextBody(oversizedReq, 100);
  assert.equal(tooLarge.ok, false);
  assert.equal(tooLarge.response.status, 413);

  const invalidPayload = validateCheckoutOrderPayload({ customer: {}, items: [] });
  assert.equal(invalidPayload.ok, false);
  assert.equal(invalidPayload.response.status, 400);

  const authRes = handleStripeRouteError(
    "create-checkout-session",
    { type: "StripeAuthenticationError", message: "Invalid API key" },
    "Fallback"
  );
  assert.equal(authRes.status, 401);
  const authBody = await authRes.json();
  assert.equal(authBody.ok, false);
  assert.doesNotMatch(authBody.error, /sk_test/);
});
