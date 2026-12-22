import { NextResponse } from "next/server";
import {
  acquireDurablePaymentLock,
  getPendingOrder,
  getVerifiedOrder,
  markDurablePaymentProcessed,
  releaseDurablePaymentLock,
} from "@/lib/order-store";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  attachReceiptCookie,
  buildVerifiedOrder,
  createStripeClient,
  getReceiptCookieFromRequest,
  handleStripeRouteError,
  hasValidReceiptCookieAccess,
  toPublicReceiptOrder,
} from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function applyPrivateNoStoreHeaders(response) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Vary", "Cookie");
  return response;
}

export async function GET(request) {
  return applyPrivateNoStoreHeaders(await getSessionStatus(request));
}

async function getSessionStatus(request) {
  let lockTarget = null;

  try {
    const rateCheck = await enforceRateLimit(request, {
      keyPrefix: "session-status",
      limit: 60,
      windowMs: 60 * 1000,
    });
    if (!rateCheck.ok) return rateCheck.response;

    const { searchParams } = new URL(request.url);
    const sessionId = String(searchParams.get("session_id") || "").trim();

    if (!sessionId) {
      return NextResponse.json(
        { ok: false, error: "Stripe Checkout Session ID is required." },
        { status: 400 }
      );
    }

    const receiptCookie = getReceiptCookieFromRequest(request);
    if (!hasValidReceiptCookieAccess(receiptCookie, sessionId)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Receipt access is restricted to the checkout session owner.",
        },
        { status: 403 }
      );
    }

    // 1. Check if already verified and recorded (e.g. by webhook or prior check)
    const existingOrder = await getVerifiedOrder(sessionId);
    if (existingOrder) {
      const response = NextResponse.json(
        { ok: true, status: "paid", order: toPublicReceiptOrder(existingOrder) },
        { status: 200 }
      );
      return attachReceiptCookie(response, request, existingOrder);
    }

    // 2. Retrieve authoritative Checkout Session state directly from Stripe API
    const { client } = createStripeClient();
    const session = await client.checkout.sessions.retrieve(sessionId, {
      expand: ["payment_intent"],
    });

    if (!session) {
      return NextResponse.json(
        { ok: false, error: "Checkout session not found." },
        { status: 404 }
      );
    }

    const paymentIntent =
      typeof session.payment_intent === "object" ? session.payment_intent : null;
    const stripePaymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : paymentIntent?.id || null;

    if (session.status === "expired") {
      return NextResponse.json(
        {
          ok: true,
          status: "expired",
          paymentStatus: session.payment_status,
          reason: "This checkout session has expired.",
        },
        { status: 200 }
      );
    }

    if (paymentIntent?.last_payment_error) {
      return NextResponse.json(
        {
          ok: true,
          status: "failed",
          paymentStatus: session.payment_status,
          reason: "Payment failed at Stripe.",
        },
        { status: 200 }
      );
    }

    if (session.payment_status !== "paid" || session.status !== "complete") {
      return NextResponse.json(
        {
          ok: true,
          status: "pending",
          paymentStatus: session.payment_status,
          sessionStatus: session.status,
        },
        { status: 200 }
      );
    }

    // 3. Session is paid and complete — reconcile with pending order under durable lock
    const pendingOrder = await getPendingOrder(sessionId);
    if (!pendingOrder) {
      return NextResponse.json(
        {
          ok: false,
          error: "Pending order details not found for this checkout session.",
        },
        { status: 404 }
      );
    }

    const sessionCurrency = String(session.currency || "").toUpperCase();
    if (
      Number(session.amount_total) !== pendingOrder.amountInPaise ||
      sessionCurrency !== pendingOrder.currencyCode.toUpperCase()
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "Paid session amount or currency did not match the order.",
        },
        { status: 400 }
      );
    }

    const lock = await acquireDurablePaymentLock({
      sessionId,
      paymentIntentId: stripePaymentIntentId,
    });
    if (!lock.ok) {
      const reconciled = await getVerifiedOrder(sessionId);
      if (reconciled) {
        const response = NextResponse.json(
          { ok: true, status: "paid", order: toPublicReceiptOrder(reconciled) },
          { status: 200 }
        );
        return attachReceiptCookie(response, request, reconciled);
      }
      return NextResponse.json(
        { ok: true, status: "pending", paymentStatus: session.payment_status },
        { status: 200 }
      );
    }
    lockTarget = { sessionId, paymentIntentId: stripePaymentIntentId };

    const paymentMethod =
      Array.isArray(session.payment_method_types) &&
      session.payment_method_types.length > 0
        ? session.payment_method_types[0]
        : "card";

    const verifiedOrder = buildVerifiedOrder({
      stripeSessionId: sessionId,
      stripePaymentIntentId,
      paymentMethod,
      summary: {
        currencyCode: pendingOrder.currencyCode,
        totalQuantity: pendingOrder.totalQuantity,
        subtotalAmount: pendingOrder.subtotalAmount,
        shippingAmount: pendingOrder.shippingAmount,
        totalAmount: pendingOrder.totalAmount,
      },
      items: pendingOrder.items,
      verifiedVia: "session-status",
    });

    await markDurablePaymentProcessed({
      sessionId,
      paymentIntentId: stripePaymentIntentId,
      order: verifiedOrder,
    });
    lockTarget = null;

    const response = NextResponse.json(
      { ok: true, status: "paid", order: toPublicReceiptOrder(verifiedOrder) },
      { status: 200 }
    );
    return attachReceiptCookie(response, request, verifiedOrder);
  } catch (error) {
    return handleStripeRouteError(
      "session-status",
      error,
      "Unable to verify Stripe Checkout Session status."
    );
  } finally {
    if (lockTarget) {
      await releaseDurablePaymentLock(lockTarget);
    }
  }
}
