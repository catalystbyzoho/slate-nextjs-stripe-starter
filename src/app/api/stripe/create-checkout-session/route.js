import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { savePendingOrder } from "@/lib/order-store";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  attachReceiptCookie,
  buildStripeLineItems,
  buildStripeShippingOptions,
  createStripeClient,
  getAppBaseUrl,
  handleStripeRouteError,
  parseJsonObjectBody,
  validateCheckoutOrderPayload,
} from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const rateCheck = await enforceRateLimit(request, {
      keyPrefix: "create-checkout-session",
      limit: 20,
      windowMs: 60 * 1000,
    });
    if (!rateCheck.ok) return rateCheck.response;

    const parsed = await parseJsonObjectBody(request);
    if (!parsed.ok) return parsed.response;
    const body = parsed.body;

    const validated = validateCheckoutOrderPayload(body);
    if (!validated.ok) return validated.response;
    const { customer, cartCalc } = validated;

    const { client } = createStripeClient();
    const appBaseUrl = getAppBaseUrl(request);
    const orderRef = `ordref_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

    const session = await client.checkout.sessions.create({
      mode: "payment",
      line_items: buildStripeLineItems(cartCalc),
      shipping_options: buildStripeShippingOptions(cartCalc),
      customer_email: customer.email,
      client_reference_id: orderRef,
      success_url: `${appBaseUrl}/order-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appBaseUrl}/checkout?cancelled=true&session_id={CHECKOUT_SESSION_ID}`,
      metadata: {
        orderRef,
        totalQuantity: String(cartCalc.totalQuantity),
        totalAmount: String(cartCalc.totalAmount),
      },
    });

    await savePendingOrder({
      stripeSessionId: session.id,
      orderRef,
      amountInPaise: cartCalc.amountInPaise,
      currencyCode: cartCalc.currencyCode,
      totalQuantity: cartCalc.totalQuantity,
      subtotalAmount: cartCalc.subtotalAmount,
      shippingAmount: cartCalc.shippingAmount,
      totalAmount: cartCalc.totalAmount,
      items: cartCalc.items,
      paymentStatus: "pending",
      createdAt: new Date().toISOString(),
    });

    const response = NextResponse.json(
      {
        ok: true,
        sessionId: session.id,
        url: session.url,
        summary: {
          totalQuantity: cartCalc.totalQuantity,
          subtotalAmount: cartCalc.subtotalAmount,
          shippingAmount: cartCalc.shippingAmount,
          totalAmount: cartCalc.totalAmount,
          currencyCode: cartCalc.currencyCode,
        },
      },
      { status: 200 }
    );
    return attachReceiptCookie(response, request, {
      id: `ord_${session.id}`,
      stripeSessionId: session.id,
    });
  } catch (error) {
    return handleStripeRouteError(
      "create-checkout-session",
      error,
      "Unable to initialize Stripe Checkout session. Please try again."
    );
  }
}
