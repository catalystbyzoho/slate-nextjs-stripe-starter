import { NextResponse } from "next/server";
import {
  acquireDurablePaymentLock,
  getPendingOrder,
  getVerifiedOrder,
  markDurablePaymentProcessed,
  recordPaymentFailure,
  releaseDurablePaymentLock,
} from "@/lib/order-store";
import {
  buildVerifiedOrder,
  createStripeClient,
  getStripeWebhookSecret,
  handleStripeRouteError,
  readBoundedTextBody,
} from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;

function extractPaymentIntentId(session) {
  if (!session?.payment_intent) return null;
  return typeof session.payment_intent === "string"
    ? session.payment_intent
    : session.payment_intent.id || null;
}

export async function POST(request) {
  let lockTarget = null;

  try {
    const rawResult = await readBoundedTextBody(request, MAX_WEBHOOK_BODY_BYTES);
    if (!rawResult.ok) return rawResult.response;
    const rawBody = rawResult.rawBody;
    const signature = request.headers.get("stripe-signature") || "";

    if (!signature.trim()) {
      return NextResponse.json(
        { ok: false, error: "Missing Stripe webhook signature." },
        { status: 400 }
      );
    }

    const webhookSecret = getStripeWebhookSecret();
    const { client } = createStripeClient();

    let event;
    try {
      event = client.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          error: err?.message
            ? `Invalid Stripe webhook signature: ${err.message}`
            : "Invalid Stripe webhook signature.",
        },
        { status: 400 }
      );
    }

    const eventType = String(event?.type || "").trim();
    const eventObject = event?.data?.object || null;

    if (
      eventType === "checkout.session.async_payment_failed" ||
      eventType === "checkout.session.expired"
    ) {
      const stripeSessionId = String(eventObject?.id || "").trim();
      const stripePaymentIntentId = extractPaymentIntentId(eventObject);
      const isExpired = eventType === "checkout.session.expired";
      await recordPaymentFailure({
        stripeSessionId,
        stripePaymentIntentId,
        status: isExpired ? "expired" : "failed",
        reason: isExpired
          ? "Checkout session expired before payment was completed."
          : "Asynchronous payment failed.",
      });
      return NextResponse.json(
        { ok: true, event: eventType, recordedFailure: true },
        { status: 200 }
      );
    }

    if (eventType === "payment_intent.payment_failed") {
      const stripeSessionId = String(
        eventObject?.metadata?.stripeSessionId || ""
      ).trim();
      const stripePaymentIntentId = String(eventObject?.id || "").trim();
      if (stripeSessionId) {
        await recordPaymentFailure({
          stripeSessionId,
          stripePaymentIntentId,
          status: "failed",
          reason:
            "Payment failed.",
        });
      }
      return NextResponse.json(
        { ok: true, event: eventType, recordedFailure: Boolean(stripeSessionId) },
        { status: 200 }
      );
    }

    if (
      eventType !== "checkout.session.completed" &&
      eventType !== "checkout.session.async_payment_succeeded"
    ) {
      return NextResponse.json(
        { ok: true, event: eventType, ignored: true },
        { status: 200 }
      );
    }

    const session = eventObject;
    const stripeSessionId = String(session?.id || "").trim();
    const stripePaymentIntentId = extractPaymentIntentId(session);

    if (!stripeSessionId) {
      return NextResponse.json(
        { ok: false, error: "Webhook payload missing Checkout Session ID." },
        { status: 400 }
      );
    }

    if (
      eventType === "checkout.session.completed" &&
      session.payment_status !== "paid"
    ) {
      return NextResponse.json(
        {
          ok: true,
          event: eventType,
          awaitingAsyncPayment: true,
          paymentStatus: session.payment_status,
        },
        { status: 200 }
      );
    }

    const existingOrder = await getVerifiedOrder(stripeSessionId);
    if (existingOrder) {
      return NextResponse.json(
        { ok: true, duplicate: true, orderId: existingOrder.id },
        { status: 200 }
      );
    }

    const lock = await acquireDurablePaymentLock({
      sessionId: stripeSessionId,
      paymentIntentId: stripePaymentIntentId,
    });
    if (!lock.ok) {
      if (lock.reason === "duplicate") {
        return NextResponse.json(
          { ok: true, duplicate: true },
          { status: 200 }
        );
      }
      return NextResponse.json(
        {
          ok: false,
          error: "Payment verification is currently in progress.",
        },
        { status: 409 }
      );
    }
    lockTarget = {
      sessionId: stripeSessionId,
      paymentIntentId: stripePaymentIntentId,
    };

    const pendingOrder = await getPendingOrder(stripeSessionId);
    let verifiedOrder = null;

    if (pendingOrder) {
      const sessionCurrency = String(session.currency || "").toUpperCase();
      if (
        Number(session.amount_total) !== pendingOrder.amountInPaise ||
        sessionCurrency !== pendingOrder.currencyCode.toUpperCase()
      ) {
        return NextResponse.json(
          {
            ok: false,
            error: "Paid session amount or currency did not match order.",
          },
          { status: 400 }
        );
      }

      const paymentMethod =
        Array.isArray(session.payment_method_types) &&
        session.payment_method_types.length > 0
          ? session.payment_method_types[0]
          : "card";

      verifiedOrder = buildVerifiedOrder({
        stripeSessionId,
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
        verifiedVia: "webhook",
      });
    }

    await markDurablePaymentProcessed({
      sessionId: stripeSessionId,
      paymentIntentId: stripePaymentIntentId,
      order: verifiedOrder,
    });
    lockTarget = null;

    return NextResponse.json(
      {
        ok: true,
        reconciled: Boolean(verifiedOrder),
        ...(verifiedOrder ? { orderId: verifiedOrder.id } : {}),
      },
      { status: 200 }
    );
  } catch (error) {
    return handleStripeRouteError(
      "webhook",
      error,
      "Unable to process Stripe webhook."
    );
  } finally {
    if (lockTarget) {
      await releaseDurablePaymentLock(lockTarget);
    }
  }
}
