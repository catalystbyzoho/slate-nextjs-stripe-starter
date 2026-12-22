"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Info,
  Loader2,
  Lock,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Truck,
  User,
} from "lucide-react";
import { useCartState } from "@/components/cart/CartProvider";
import { formatMoney } from "@/lib/format";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/pricing";
import { validateCustomerPayload } from "@/lib/validation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

const TRANSIENT_GATEWAY_STATUSES = new Set([502, 503, 504]);
const PAYMENT_RETRY_DELAYS_MS = [800, 1600];
const PAYMENT_API_TIMEOUT_MS = 15000;

function waitMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postPaymentJson(path, payload) {
  for (let attempt = 0; attempt <= PAYMENT_RETRY_DELAYS_MS.length; attempt += 1) {
    let response;
    try {
      response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal:
          typeof AbortSignal !== "undefined" &&
          typeof AbortSignal.timeout === "function"
            ? AbortSignal.timeout(PAYMENT_API_TIMEOUT_MS)
            : undefined,
      });
    } catch (fetchError) {
      if (attempt < PAYMENT_RETRY_DELAYS_MS.length) {
        await waitMs(PAYMENT_RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw new Error(
        fetchError?.name === "TimeoutError"
          ? `Payment request (${path}) timed out. Please try again.`
          : `Unable to reach payment API (${path}). Please check your connection and try again.`
      );
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      if (
        TRANSIENT_GATEWAY_STATUSES.has(response.status) &&
        attempt < PAYMENT_RETRY_DELAYS_MS.length
      ) {
        await waitMs(PAYMENT_RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw new Error(
        `Payment endpoint (${path}) returned HTTP ${response.status} instead of JSON.`
      );
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(
        `Payment endpoint (${path}) returned invalid JSON (HTTP ${response.status}).`
      );
    }
    return { response, data };
  }
}

function CheckoutSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <Skeleton className="h-96 w-full rounded-4xl" />
      </div>
      <div className="space-y-4 lg:col-span-5">
        <Skeleton className="h-80 w-full rounded-4xl" />
      </div>
    </div>
  );
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const isCancelled = searchParams.get("cancelled") === "true";

  const { isHydrated, cart, cartItems } = useCartState();

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    postalCode: "",
    notes: "",
  });
  const [statusMessage, setStatusMessage] = useState(null);
  const [error, setError] = useState(null);
  const [cancelledNotice, setCancelledNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const paymentLockRef = useRef(false);

  useEffect(() => {
    if (!isHydrated) return;
    if (isCancelled) {
      setCancelledNotice(true);
    }
  }, [isHydrated, isCancelled]);

  const lines = cart?.lines ?? [];
  const subtotal = cart?.cost?.subtotalAmount;
  const shipping = cart?.cost?.shippingAmount;
  const total = cart?.cost?.totalAmount;
  const subtotalNumeric = Number(subtotal?.amount || 0);

  function handleFieldChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleCheckoutSubmit(event) {
    event.preventDefault();
    if (paymentLockRef.current || isSubmitting) return;

    setError(null);
    setCancelledNotice(false);
    setStatusMessage(null);

    if (!cartItems.length) {
      setError("Your shopping bag is empty.");
      return;
    }

    const validation = validateCustomerPayload(form);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    paymentLockRef.current = true;
    setIsSubmitting(true);
    setStatusMessage("Validating cart and creating secure Stripe session...");

    try {
      const itemsPayload = cartItems.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      }));
      const customerSnapshot = validation.customer;

      const { response: createResponse, data: createData } =
        await postPaymentJson("/api/stripe/create-checkout-session", {
          items: itemsPayload,
          customer: customerSnapshot,
        });

      if (!createResponse.ok || !createData.ok || !createData.url) {
        throw new Error(
          createData?.error || "Unable to create Stripe Checkout session."
        );
      }

      setStatusMessage("Redirecting to Stripe Checkout...");
      window.location.assign(createData.url);
    } catch (err) {
      paymentLockRef.current = false;
      setIsSubmitting(false);
      setStatusMessage(null);
      setError(
        err?.message || "Something went wrong while starting checkout."
      );
    }
  }

  return (
    <div className="storefront-container storefront-section max-w-6xl">
      <div className="mb-8 flex flex-col gap-5 border-b border-border/80 pb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <p className="storefront-kicker">Secure Checkout</p>
              <Badge variant="secondary" className="gap-1 text-[11px] font-medium">
                <Lock className="size-3" />
                Encrypted
              </Badge>
            </div>
            <h1 className="storefront-heading text-3xl font-semibold sm:text-4xl">
              Checkout
            </h1>
          </div>
          <Link
            href="/"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="size-4" />
            Continue Shopping
          </Link>
        </div>

        <nav
          aria-label="Checkout progress"
          className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground sm:gap-4"
        >
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <CheckCircle2 className="size-3.5 text-emerald-400" />
            1. Shopping Bag
          </span>
          <span className="text-border">/</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/70 px-2.5 py-1 text-foreground">
            <span className="size-1.5 rounded-full bg-primary" />
            2. Shipping &amp; Contact
          </span>
          <span className="text-border">/</span>
          <span className="inline-flex items-center gap-1.5">
            3. Stripe Payment
          </span>
        </nav>
      </div>

      {!isHydrated ? (
        <CheckoutSkeleton />
      ) : lines.length === 0 ? (
        <Empty className="border py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShoppingBag />
            </EmptyMedia>
            <EmptyTitle>Your bag is empty</EmptyTitle>
            <EmptyDescription>
              Add products to your shopping bag before proceeding to checkout.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/" className={buttonVariants()}>
              Browse Products
              <ArrowRight className="size-4" />
            </Link>
          </EmptyContent>
        </Empty>
      ) : (
        <form
          onSubmit={handleCheckoutSubmit}
          className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start"
        >
          <div className="space-y-6 lg:col-span-7">
            {cancelledNotice && (
              <Alert>
                <Info />
                <AlertTitle>Checkout Cancelled</AlertTitle>
                <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    Your Stripe Checkout session was cancelled. Your shopping bag
                    and shipping details are still in the form below.
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setCancelledNotice(false);
                    }}
                  >
                    Dismiss
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Checkout Notice</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Card className="border-border/80 bg-card/95 shadow-(--storefront-shadow-card)">
              <CardHeader className="border-b border-border/80 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-secondary/80 text-foreground">
                    <User className="size-4" />
                  </span>
                  <div>
                    <CardTitle className="text-base">Contact Information</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      Used for order confirmation and delivery updates.
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 pt-5 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="checkout-fullName"
                    className="text-xs font-medium text-foreground/90"
                  >
                    Full Name *
                  </label>
                  <Input
                    id="checkout-fullName"
                    type="text"
                    required
                    disabled={isSubmitting}
                    value={form.fullName}
                    onChange={(e) =>
                      handleFieldChange("fullName", e.target.value)
                    }
                    placeholder="Aarav Sharma"
                    className="h-10 bg-background/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="checkout-email"
                    className="text-xs font-medium text-foreground/90"
                  >
                    Email Address *
                  </label>
                  <Input
                    id="checkout-email"
                    type="email"
                    required
                    disabled={isSubmitting}
                    value={form.email}
                    onChange={(e) => handleFieldChange("email", e.target.value)}
                    placeholder="aarav@example.com"
                    className="h-10 bg-background/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="checkout-phone"
                    className="text-xs font-medium text-foreground/90"
                  >
                    Phone Number *
                  </label>
                  <Input
                    id="checkout-phone"
                    type="tel"
                    required
                    disabled={isSubmitting}
                    value={form.phone}
                    onChange={(e) => handleFieldChange("phone", e.target.value)}
                    placeholder="9876543210"
                    className="h-10 bg-background/60"
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/80 bg-card/95 shadow-(--storefront-shadow-card)">
              <CardHeader className="border-b border-border/80 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-secondary/80 text-foreground">
                    <MapPin className="size-4" />
                  </span>
                  <div>
                    <CardTitle className="text-base">Shipping Address</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      Where your order will be dispatched.
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 pt-5 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="checkout-address1"
                    className="text-xs font-medium text-foreground/90"
                  >
                    Address Line 1 *
                  </label>
                  <Input
                    id="checkout-address1"
                    type="text"
                    required
                    disabled={isSubmitting}
                    value={form.addressLine1}
                    onChange={(e) =>
                      handleFieldChange("addressLine1", e.target.value)
                    }
                    placeholder="42 Indiranagar 100 Feet Road"
                    className="h-10 bg-background/60"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="checkout-address2"
                    className="text-xs font-medium text-foreground/90"
                  >
                    Apartment, Landmark (Optional)
                  </label>
                  <Input
                    id="checkout-address2"
                    type="text"
                    disabled={isSubmitting}
                    value={form.addressLine2}
                    onChange={(e) =>
                      handleFieldChange("addressLine2", e.target.value)
                    }
                    placeholder="Floor 3, Near Metro Station"
                    className="h-10 bg-background/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="checkout-city"
                    className="text-xs font-medium text-foreground/90"
                  >
                    City *
                  </label>
                  <Input
                    id="checkout-city"
                    type="text"
                    required
                    disabled={isSubmitting}
                    value={form.city}
                    onChange={(e) => handleFieldChange("city", e.target.value)}
                    placeholder="Bengaluru"
                    className="h-10 bg-background/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="checkout-state"
                    className="text-xs font-medium text-foreground/90"
                  >
                    State *
                  </label>
                  <Input
                    id="checkout-state"
                    type="text"
                    required
                    disabled={isSubmitting}
                    value={form.state}
                    onChange={(e) => handleFieldChange("state", e.target.value)}
                    placeholder="Karnataka"
                    className="h-10 bg-background/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="checkout-postalCode"
                    className="text-xs font-medium text-foreground/90"
                  >
                    PIN / Postal Code *
                  </label>
                  <Input
                    id="checkout-postalCode"
                    type="text"
                    required
                    disabled={isSubmitting}
                    value={form.postalCode}
                    onChange={(e) =>
                      handleFieldChange("postalCode", e.target.value)
                    }
                    placeholder="560038"
                    className="h-10 bg-background/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="checkout-notes"
                    className="text-xs font-medium text-foreground/90"
                  >
                    Delivery Note (Optional)
                  </label>
                  <Input
                    id="checkout-notes"
                    type="text"
                    disabled={isSubmitting}
                    value={form.notes}
                    onChange={(e) => handleFieldChange("notes", e.target.value)}
                    placeholder="Call on arrival"
                    className="h-10 bg-background/60"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-5">
            <Card className="sticky top-24 border-border/80 bg-card/95 shadow-(--storefront-shadow-card)">
              <CardHeader className="flex flex-row items-center justify-between border-b border-border/80 pb-4">
                <CardTitle className="text-base">Order Summary</CardTitle>
                <Badge variant="secondary" className="tabular-nums">
                  {cart.totalQuantity}{" "}
                  {cart.totalQuantity === 1 ? "item" : "items"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-5 pt-5">
                <ul className="divide-y divide-border/70">
                  {lines.map((line) => {
                    const merchandise = line.merchandise;
                    const product = merchandise?.product;
                    const image = merchandise?.image;
                    return (
                      <li
                        key={line.id}
                        className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="relative size-14 shrink-0 overflow-hidden rounded-(--storefront-radius-control) border border-border bg-(--storefront-surface-media)">
                          {image?.url && (
                            <Image
                              src={image.url}
                              alt={image.altText || product?.title || "Product"}
                              fill
                              sizes="56px"
                              className="object-cover"
                            />
                          )}
                          <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full border border-border bg-background text-[10px] font-semibold text-foreground tabular-nums shadow-xs">
                            {line.quantity}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-1 text-sm font-medium text-foreground">
                            {product?.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {merchandise?.title}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold tabular-nums">
                          {formatMoney(line.cost?.totalAmount)}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">
                  <Truck className="size-3.5 shrink-0 text-foreground" />
                  {subtotalNumeric >= FREE_SHIPPING_THRESHOLD ? (
                    <span className="text-foreground/90">
                      Complimentary standard shipping unlocked.
                    </span>
                  ) : (
                    <span>
                      Add{" "}
                      <span className="font-medium text-foreground">
                        {formatMoney({
                          amount: String(FREE_SHIPPING_THRESHOLD - subtotalNumeric),
                          currencyCode: subtotal?.currencyCode || "INR",
                        })}
                      </span>{" "}
                      more for free shipping.
                    </span>
                  )}
                </div>

                <Separator className="bg-border/70" />

                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium tabular-nums">
                      {formatMoney(subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Shipping</span>
                    <span className="font-medium tabular-nums">
                      {subtotalNumeric >= FREE_SHIPPING_THRESHOLD ? (
                        <span className="text-emerald-400">Free</span>
                      ) : (
                        formatMoney(shipping)
                      )}
                    </span>
                  </div>
                  <Separator className="my-2 bg-border/70" />
                  <div className="flex items-center justify-between text-base font-semibold">
                    <span>Total Payable</span>
                    <span className="text-lg tabular-nums">
                      {formatMoney(total)}
                    </span>
                  </div>
                </div>

                {statusMessage && (
                  <p className="text-xs font-medium text-muted-foreground">
                    {statusMessage}
                  </p>
                )}

                <Button
                  type="submit"
                  size="lg"
                  disabled={isSubmitting}
                  className="h-11 w-full gap-2 font-semibold shadow-sm"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Redirecting to Stripe...
                    </>
                  ) : (
                    <>
                      <CreditCard className="size-4" />
                      Pay {formatMoney(total)} with Stripe
                    </>
                  )}
                </Button>

                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Lock className="size-3.5" />
                    256-bit TLS
                  </span>
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="size-3.5" />
                    Server-verified Stripe Checkout
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </form>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="storefront-container storefront-section">
          <CheckoutSkeleton />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
