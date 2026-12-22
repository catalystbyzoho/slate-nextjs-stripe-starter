"use client";

import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import {
  useCartActions,
  useCartDrawer,
  useCartState,
} from "@/components/cart/CartProvider";
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { STORE_CURRENCY } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { FREE_SHIPPING_THRESHOLD, MAX_ITEM_QUANTITY } from "@/lib/pricing";

export function CartDrawer() {
  const { cart, totalQuantity } = useCartState();
  const { isOpen, setIsOpen, error, clearError } = useCartDrawer();
  const { updateQuantity, removeItem } = useCartActions();

  const lines = cart?.lines ?? [];
  const subtotal = cart?.cost?.subtotalAmount;
  const shipping = cart?.cost?.shippingAmount;
  const total = cart?.cost?.totalAmount;
  const subtotalNumeric = Number(subtotal?.amount || 0);
  const qualifiesForFreeShipping = subtotalNumeric >= FREE_SHIPPING_THRESHOLD;

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
      >
        <SheetHeader className="storefront-surface-subtle border-b px-6 py-4">
          <div className="flex items-center gap-2.5">
            <SheetTitle className="text-base font-semibold">
              Shopping Bag
            </SheetTitle>
            <Badge variant="secondary" className="tabular-nums">
              {totalQuantity}
            </Badge>
          </div>
          <SheetDescription>
            Review your items and proceed to secure Stripe Checkout.
          </SheetDescription>
        </SheetHeader>

        {error && (
          <div className="px-6 pt-4">
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{error}</AlertDescription>
              <AlertAction>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={clearError}
                >
                  Dismiss
                </Button>
              </AlertAction>
            </Alert>
          </div>
        )}

        {lines.length === 0 ? (
          <Empty className="px-6 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon" className="size-12">
                <ShoppingBag className="size-5" />
              </EmptyMedia>
              <EmptyTitle className="text-base">Your bag is empty</EmptyTitle>
              <EmptyDescription>
                Explore our product catalogue to find something you love.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Link
                href="/"
                onClick={() => setIsOpen(false)}
                className={buttonVariants({ className: "mt-2" })}
              >
                Browse Products
                <ArrowRight className="size-4" />
              </Link>
            </EmptyContent>
          </Empty>
        ) : (
          <>
            <ScrollArea className="min-h-0 flex-1">
              <div className="px-6 py-4">
                <ul className="divide-y divide-border">
                  {lines.map((line) => {
                    const merchandise = line.merchandise;
                    const product = merchandise?.product;
                    const image = merchandise?.image;
                    const variantLabel =
                      merchandise?.title &&
                      merchandise.title !== "Default Title"
                        ? merchandise.title
                        : null;

                    return (
                      <li
                        key={line.id}
                        className="flex gap-4 py-4 first:pt-0 last:pb-0"
                      >
                        <Link
                          href={
                            product?.handle
                              ? `/products/${product.handle}`
                              : "/"
                          }
                          onClick={() => setIsOpen(false)}
                          className="relative size-20 shrink-0 overflow-hidden rounded-(--storefront-radius-control) border border-border bg-(--storefront-surface-media)"
                        >
                          {image?.url ? (
                            <Image
                              src={image.url}
                              alt={
                                image.altText ||
                                product?.title ||
                                "Product image"
                              }
                              fill
                              sizes="80px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center text-muted-foreground">
                              <ShoppingBag className="size-5" />
                            </div>
                          )}
                        </Link>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <Link
                                href={
                                  product?.handle
                                    ? `/products/${product.handle}`
                                    : "/"
                                }
                                onClick={() => setIsOpen(false)}
                                className="line-clamp-1 text-sm font-medium hover:underline"
                              >
                                {product?.title || "Product"}
                              </Link>
                              {variantLabel && (
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                  {variantLabel}
                                </p>
                              )}
                            </div>
                            <p className="shrink-0 text-sm font-medium tabular-nums">
                              {formatMoney(line.cost?.totalAmount)}
                            </p>
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            <div className="storefront-control-frame inline-flex items-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label="Decrease quantity"
                                onClick={() =>
                                  updateQuantity(line.id, line.quantity - 1)
                                }
                              >
                                <Minus className="size-3" />
                              </Button>
                              <span className="min-w-8 text-center text-xs font-medium tabular-nums">
                                {line.quantity}
                              </span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label="Increase quantity"
                                disabled={line.quantity >= MAX_ITEM_QUANTITY}
                                onClick={() =>
                                  updateQuantity(line.id, line.quantity + 1)
                                }
                              >
                                <Plus className="size-3" />
                              </Button>
                            </div>

                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label="Remove item"
                              className="text-muted-foreground hover:text-destructive"
                              onClick={() => removeItem(line.id)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </ScrollArea>

            <SheetFooter className="storefront-surface-subtle border-t px-6 py-5">
              <div className="w-full space-y-4">
                <div className="space-y-1.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium tabular-nums">
                      {formatMoney(subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Shipping</span>
                    <span className="font-medium tabular-nums">
                      {qualifiesForFreeShipping
                        ? "Free"
                        : formatMoney(shipping)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-medium">Estimated Total</span>
                    <span className="text-base font-semibold tabular-nums">
                      {formatMoney(total)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {qualifiesForFreeShipping
                      ? "Your order qualifies for complimentary shipping."
                      : `Add ${formatMoney({
                          amount: Math.max(
                            0,
                            FREE_SHIPPING_THRESHOLD - subtotalNumeric
                          ),
                          currencyCode: STORE_CURRENCY,
                        })} more for free shipping.`}
                  </p>
                </div>

                <Separator />

                <Link
                  href="/checkout"
                  onClick={() => setIsOpen(false)}
                  className={buttonVariants({
                    size: "lg",
                    className: "h-10 w-full gap-2",
                  })}
                >
                  Proceed to Checkout
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
