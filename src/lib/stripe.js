import "server-only";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { calculateAuthoritativeCart } from "@/lib/pricing";
import { validateCustomerPayload } from "@/lib/validation";

const RECEIPT_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_RECEIPT_COOKIE_ENTRIES = 10;
const RECEIPT_TOKEN_DOMAIN = "shop:stripe-order-receipt:v1";

export const RECEIPT_COOKIE_NAME = "shop_receipt_access";

export function getStripeCredentials() {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

  if (
    !secretKey ||
    secretKey.includes("your_stripe_secret_key_here") ||
    secretKey.includes("sk_test_your_") ||
    secretKey.includes("sk_live_your_")
  ) {
    const configError = new Error(
      "Payment gateway is not configured on the server."
    );
    configError.statusCode = 503;
    throw configError;
  }

  return { secretKey };
}

export function getStripeWebhookSecret() {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (
    !webhookSecret ||
    webhookSecret.includes("your_stripe_webhook_secret_here") ||
    webhookSecret.includes("whsec_your_")
  ) {
    const configError = new Error(
      "Stripe webhook secret is not configured on the server."
    );
    configError.statusCode = 503;
    throw configError;
  }

  return webhookSecret;
}

export function getAppBaseUrl(request) {
  const configured = process.env.APP_BASE_URL?.trim();
  const isProd = process.env.NODE_ENV === "production";

  if (configured) {
    let parsed;
    try {
      parsed = new URL(configured);
    } catch {
      const configError = new Error(
        "APP_BASE_URL must be a valid URL."
      );
      configError.statusCode = 503;
      throw configError;
    }

    if (isProd && parsed.protocol !== "https:") {
      const configError = new Error(
        "APP_BASE_URL must use HTTPS in hosted deployments."
      );
      configError.statusCode = 503;
      throw configError;
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      const configError = new Error(
        "APP_BASE_URL must use HTTP or HTTPS."
      );
      configError.statusCode = 503;
      throw configError;
    }

    return parsed.origin;
  }

  if (isProd) {
    const configError = new Error(
      "APP_BASE_URL is not configured on the server."
    );
    configError.statusCode = 503;
    throw configError;
  }

  // In local development/test only, allow loopback host/origin so dynamic ports (e.g. :3003) work
  try {
    const originHeader = request?.headers?.get?.("origin")?.trim();
    if (originHeader) {
      const parsedOrigin = new URL(originHeader);
      if (
        (parsedOrigin.protocol === "http:" ||
          parsedOrigin.protocol === "https:") &&
        isLocalHostHeader(parsedOrigin.host)
      ) {
        return parsedOrigin.origin;
      }
    }

    const hostHeader = request?.headers?.get?.("host")?.trim();
    if (hostHeader && isLocalHostHeader(hostHeader)) {
      const proto = isHttpsRequest(request) ? "https" : "http";
      return `${proto}://${hostHeader}`;
    }

    if (request?.url) {
      const parsedReqUrl = new URL(request.url);
      if (isLocalHostHeader(parsedReqUrl.host)) {
        return parsedReqUrl.origin;
      }
    }
  } catch {
    // Fall back to default local origin
  }

  return "http://localhost:3000";
}

export function createStripeClient() {
  const { secretKey } = getStripeCredentials();
  return {
    client: new Stripe(secretKey),
    secretKey,
  };
}

export function buildStripeLineItems(cartCalc) {
  const currency = String(cartCalc?.currencyCode || "INR").toLowerCase();
  return (cartCalc?.items || []).map((item) => ({
    price_data: {
      currency,
      unit_amount: Math.round(Number(item.unitPrice) * 100),
      product_data: {
        name: item.title,
        description: item.variantTitle ? `Variant: ${item.variantTitle}` : undefined,
        metadata: {
          productId: item.productId,
          variantId: item.variantId,
          handle: item.handle,
        },
      },
    },
    quantity: item.quantity,
  }));
}

export function buildStripeShippingOptions(cartCalc) {
  const currency = String(cartCalc?.currencyCode || "INR").toLowerCase();
  const shippingPaise = Math.round(Number(cartCalc?.shippingAmount || 0) * 100);
  return [
    {
      shipping_rate_data: {
        type: "fixed_amount",
        fixed_amount: {
          amount: shippingPaise,
          currency,
        },
        display_name:
          shippingPaise === 0 ? "Free Standard Shipping" : "Standard Shipping",
      },
    },
  ];
}

function deriveDomainKey(secretKey, domain) {
  return crypto.createHmac("sha256", secretKey).update(domain).digest();
}

function timingSafeHexEqual(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string") {
    return false;
  }
  const providedBuffer = Buffer.from(provided, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  if (providedBuffer.length !== expectedBuffer.length) return false;
  return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
}

function signReceiptEntry({ id, sessId, exp }) {
  const { secretKey } = getStripeCredentials();
  const receiptKey = deriveDomainKey(secretKey, RECEIPT_TOKEN_DOMAIN);
  return crypto
    .createHmac("sha256", receiptKey)
    .update(`${id}|${sessId}|${exp}`)
    .digest("hex");
}

function parseReceiptCookieEntries(cookieValue) {
  if (typeof cookieValue !== "string" || !cookieValue.trim()) return [];
  try {
    const parsed = JSON.parse(cookieValue);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (entry) =>
        entry &&
        typeof entry.id === "string" &&
        typeof entry.sessId === "string" &&
        Number.isSafeInteger(entry.exp) &&
        entry.exp >= now &&
        typeof entry.sig === "string" &&
        timingSafeHexEqual(entry.sig, signReceiptEntry(entry))
    );
  } catch {
    return [];
  }
}

export function buildUpdatedReceiptCookieValue(
  existingCookieValue,
  { orderId, stripeSessionId }
) {
  const existing = parseReceiptCookieEntries(existingCookieValue).filter(
    (entry) => entry.id !== orderId && entry.sessId !== stripeSessionId
  );
  const exp = Date.now() + RECEIPT_TOKEN_TTL_MS;
  const nextEntry = {
    id: orderId,
    sessId: stripeSessionId,
    exp,
    sig: signReceiptEntry({ id: orderId, sessId: stripeSessionId, exp }),
  };
  const nextList = [nextEntry, ...existing].slice(
    0,
    MAX_RECEIPT_COOKIE_ENTRIES
  );
  return JSON.stringify(nextList);
}

export function getReceiptCookieFromRequest(request) {
  const nextCookie = request?.cookies?.get?.(RECEIPT_COOKIE_NAME)?.value;
  if (typeof nextCookie === "string" && nextCookie) {
    return nextCookie;
  }
  const cookieHeader = request?.headers?.get?.("cookie");
  if (typeof cookieHeader !== "string" || !cookieHeader) {
    return "";
  }
  const prefix = `${RECEIPT_COOKIE_NAME}=`;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      const raw = trimmed.slice(prefix.length);
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  return "";
}

export function hasValidReceiptCookieAccess(cookieValue, targetIdentifier) {
  if (!targetIdentifier || typeof targetIdentifier !== "string") return false;
  const entries = parseReceiptCookieEntries(cookieValue);
  return entries.some(
    (entry) =>
      entry.id === targetIdentifier || entry.sessId === targetIdentifier
  );
}

/**
 * Project a verified order to only the minimal fields required by the confirmation page.
 */
export function toPublicReceiptOrder(order) {
  if (!order || typeof order !== "object") return null;
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    currencyCode: order.currencyCode,
    subtotalAmount: order.subtotalAmount,
    shippingAmount: order.shippingAmount,
    totalAmount: order.totalAmount,
    items: Array.isArray(order.items)
      ? order.items.map((item) => ({
          variantId: item.variantId,
          handle: item.handle,
          title: item.title,
          variantTitle: item.variantTitle,
          quantity: item.quantity,
          lineTotal: item.lineTotal,
          image: item.image || null,
        }))
      : [],
  };
}

function isLocalHostHeader(host) {
  const hostname = String(host || "")
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "");
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]"
  );
}

function isHttpsRequest(request) {
  try {
    const forwardedProto = (
      request?.headers?.get?.("x-forwarded-proto") || ""
    )
      .split(",")[0]
      .trim()
      .toLowerCase();
    if (forwardedProto === "https") {
      return true;
    }
    if (forwardedProto === "http") {
      return false;
    }
    if (request?.url && new URL(request.url).protocol === "https:") {
      return true;
    }
    if (process.env.NODE_ENV === "production") {
      const host = request?.headers?.get?.("host") || "";
      if (host && !isLocalHostHeader(host)) {
        return true;
      }
    }
  } catch {
    // Ignore malformed URLs in tests
  }
  return false;
}

export function attachReceiptCookie(response, request, order) {
  if (!response || !order?.id || !order?.stripeSessionId) return response;
  try {
    const existing = getReceiptCookieFromRequest(request);
    const nextValue = buildUpdatedReceiptCookieValue(existing, {
      orderId: order.id,
      stripeSessionId: order.stripeSessionId,
    });
    response.cookies.set(RECEIPT_COOKIE_NAME, nextValue, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(request),
      path: "/",
      maxAge: Math.floor(RECEIPT_TOKEN_TTL_MS / 1000),
    });
  } catch {
    // Non-fatal if cookie signing/setting is unavailable
  }
  return response;
}

export function buildVerifiedOrder({
  stripeSessionId,
  stripePaymentIntentId = null,
  paymentMethod = "card",
  summary,
  items,
  verifiedVia = "checkout",
}) {
  const now = new Date().toISOString();
  const shortSuffix = crypto
    .createHash("sha256")
    .update(stripeSessionId)
    .digest("hex")
    .slice(0, 6)
    .toUpperCase();

  return {
    id: `ord_${stripeSessionId}`,
    orderNumber: `ORD-${shortSuffix}`,
    stripeSessionId,
    stripePaymentIntentId: stripePaymentIntentId || null,
    paymentMethod: paymentMethod || "card",
    status: "paid",
    verifiedVia,
    verifiedAt: now,
    createdAt: now,
    currencyCode: summary.currencyCode,
    totalQuantity: summary.totalQuantity,
    subtotalAmount: summary.subtotalAmount,
    shippingAmount: summary.shippingAmount,
    totalAmount: summary.totalAmount,
    items,
  };
}

const DEFAULT_MAX_JSON_BYTES = 64 * 1024;

/**
 * Read a request body as UTF-8 text while enforcing a maximum byte limit.
 */
export async function readBoundedTextBody(
  request,
  maxBytes = DEFAULT_MAX_JSON_BYTES
) {
  const contentLengthHeader = request?.headers?.get?.("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { ok: false, error: "Request payload is too large." },
          { status: 413 }
        ),
      };
    }
  }

  let rawBody;
  try {
    rawBody = await request.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Unable to read request payload." },
        { status: 400 }
      ),
    };
  }

  if (Buffer.byteLength(rawBody, "utf8") > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Request payload is too large." },
        { status: 413 }
      ),
    };
  }

  return { ok: true, rawBody };
}

/**
 * Parse and validate a bounded JSON plain-object request body, returning an error NextResponse on failure.
 */
export async function parseJsonObjectBody(
  request,
  { maxBytes = DEFAULT_MAX_JSON_BYTES } = {}
) {
  const rawResult = await readBoundedTextBody(request, maxBytes);
  if (!rawResult.ok) return rawResult;

  let body;
  try {
    body = JSON.parse(rawResult.rawBody);
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Invalid JSON request payload." },
        { status: 400 }
      ),
    };
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Invalid request payload." },
        { status: 400 }
      ),
    };
  }

  return { ok: true, body };
}

/**
 * Validate customer shipping payload and calculate authoritative cart totals for checkout routes.
 */
export function validateCheckoutOrderPayload(body) {
  const customerCheck = validateCustomerPayload(body?.customer);
  if (!customerCheck.ok) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: customerCheck.error },
        { status: 400 }
      ),
    };
  }

  const cartCalc = calculateAuthoritativeCart(body?.items);
  if (!cartCalc.ok) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: cartCalc.error },
        { status: 400 }
      ),
    };
  }

  return {
    ok: true,
    customer: customerCheck.customer,
    cartCalc,
  };
}

/**
 * Log Stripe server error details internally and return a sanitized HTTP response.
 */
export function handleStripeRouteError(routeName, error, fallbackMessage) {
  const isAuthError = error?.type === "StripeAuthenticationError";
  const statusCode = isAuthError
    ? 401
    : typeof error?.statusCode === "number" &&
        error.statusCode >= 400 &&
        error.statusCode < 600
      ? error.statusCode
      : 500;

  console.error(`[Stripe ${routeName}]`, {
    statusCode,
    type: error?.type,
    code: error?.code,
  });

  const publicMessage =
    statusCode === 503
      ? error?.message === "Stripe webhook secret is not configured on the server."
        ? "Stripe webhook secret is not configured on the server."
        : error?.message ===
            "Shared Redis storage is required in hosted deployments."
          ? "Shared Redis storage is required in hosted deployments."
          : "Payment gateway is not configured on the server."
      : statusCode === 401
        ? "Payment gateway authentication failed. Please verify server configuration."
        : fallbackMessage;

  return NextResponse.json(
    { ok: false, error: publicMessage },
    { status: statusCode }
  );
}
