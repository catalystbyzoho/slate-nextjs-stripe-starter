"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { useCartActions } from "@/components/cart/CartProvider";
import { ProductGallery } from "@/components/product/ProductGallery";
import { WishlistButton } from "@/components/product/WishlistButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { STORE_CURRENCY } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { FREE_SHIPPING_THRESHOLD, MAX_ITEM_QUANTITY } from "@/lib/pricing";
import { cn } from "@/lib/utils";

function findMatchingVariant(variants, selectedOptions) {
  return (
    variants.find((variant) =>
      variant.selectedOptions?.every(
        (opt) => selectedOptions[opt.name] === opt.value
      )
    ) || null
  );
}

export function ProductDetailsClient({ product }) {
  const { addItem } = useCartActions();

  const variants = useMemo(() => product.variants || [], [product.variants]);
  const options = useMemo(
    () =>
      (product.options || []).filter(
        (opt) =>
          !(
            opt.name === "Title" &&
            opt.values?.length === 1 &&
            opt.values[0] === "Default Title"
          )
      ),
    [product.options]
  );

  const initialVariant =
    variants.find((v) => v.availableForSale) || variants[0] || null;

  const [selectedOptions, setSelectedOptions] = useState(() => {
    const initial = {};
    if (initialVariant?.selectedOptions) {
      for (const opt of initialVariant.selectedOptions) {
        initial[opt.name] = opt.value;
      }
    }
    return initial;
  });

  const galleryImages = useMemo(() => {
    const seen = new Set();
    const list = [];
    const candidates = [
      ...(product.images || []),
      ...variants.map((v) => v.image).filter(Boolean),
    ];
    for (const img of candidates) {
      if (img?.url && !seen.has(img.url)) {
        seen.add(img.url);
        list.push(img);
      }
    }
    return list;
  }, [product.images, variants]);

  const [activeImageUrl, setActiveImageUrl] = useState(
    initialVariant?.image?.url ||
      product.featuredImage?.url ||
      galleryImages[0]?.url ||
      null
  );

  const [quantity, setQuantity] = useState(1);

  const selectedVariant = useMemo(() => {
    if (!variants.length) return null;
    if (!options.length) return variants[0];
    return findMatchingVariant(variants, selectedOptions);
  }, [variants, options.length, selectedOptions]);

  const activePrice =
    selectedVariant?.price || product.priceRange?.minVariantPrice;
  const activeCompareAt = selectedVariant
    ? selectedVariant.compareAtPrice
    : product.compareAtPriceRange?.minVariantPrice;

  const isOnSale =
    activeCompareAt &&
    activePrice &&
    Number(activeCompareAt.amount) > Number(activePrice.amount);

  const isAvailable = Boolean(
    product.availableForSale && selectedVariant?.availableForSale
  );

  function handleOptionChange(optionName, value) {
    const nextOptions = { ...selectedOptions, [optionName]: value };
    setSelectedOptions(nextOptions);
    const matched = findMatchingVariant(variants, nextOptions);
    if (matched?.image?.url) {
      setActiveImageUrl(matched.image.url);
    }
  }

  function isOptionValueAvailable(optionName, value) {
    const testOptions = { ...selectedOptions, [optionName]: value };
    const matched = findMatchingVariant(variants, testOptions);
    if (matched) return matched.availableForSale;
    return variants.some(
      (v) =>
        v.availableForSale &&
        v.selectedOptions?.some(
          (o) => o.name === optionName && o.value === value
        )
    );
  }

  function handleAddToCart() {
    if (!selectedVariant?.id || !isAvailable) return;
    addItem(selectedVariant.id, quantity);
  }

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
      <div className="lg:col-span-7">
        <ProductGallery
          images={galleryImages}
          title={product.title}
          activeImageUrl={activeImageUrl}
          onSelectImage={setActiveImageUrl}
        />
      </div>

      <div className="lg:col-span-5">
        <div className="sticky top-24 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {product.vendor && (
                <span className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  {product.vendor}
                </span>
              )}
              {product.productType && (
                <Badge variant="secondary">{product.productType}</Badge>
              )}
              {!isAvailable && (
                <Badge variant="destructive">Out of Stock</Badge>
              )}
              {isAvailable && isOnSale && <Badge>Sale</Badge>}
            </div>

            <h1 className="storefront-heading text-2xl font-semibold sm:text-3xl">
              {product.title}
            </h1>

            <div className="flex items-baseline gap-3">
              <span className="text-xl font-semibold tabular-nums">
                {formatMoney(activePrice)}
              </span>
              {isOnSale && (
                <span className="text-sm text-muted-foreground line-through tabular-nums">
                  {formatMoney(activeCompareAt)}
                </span>
              )}
            </div>
          </div>

          <Separator />

          {options.length > 0 && (
            <div className="space-y-5">
              {options.map((option) => (
                <div key={option.id || option.name} className="space-y-2.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{option.name}</span>
                    <span className="text-muted-foreground">
                      {selectedOptions[option.name]}
                    </span>
                  </div>
                  <ToggleGroup
                    variant="outline"
                    spacing={2}
                    value={
                      selectedOptions[option.name]
                        ? [selectedOptions[option.name]]
                        : []
                    }
                    onValueChange={(nextValues) => {
                      const next = nextValues[0];
                      if (next) {
                        handleOptionChange(option.name, next);
                      }
                    }}
                    className="w-full flex-wrap"
                  >
                    {option.values.map((value) => {
                      const isSelected = selectedOptions[option.name] === value;
                      const valueAvailable = isOptionValueAvailable(
                        option.name,
                        value
                      );

                      return (
                        <ToggleGroupItem
                          key={value}
                          value={value}
                          className={cn(
                            "h-9 px-3.5 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90",
                            !valueAvailable &&
                              !isSelected &&
                              "opacity-50 line-through"
                          )}
                        >
                          {isSelected && <Check className="size-3.5" />}
                          {value}
                        </ToggleGroupItem>
                      );
                    })}
                  </ToggleGroup>
                </div>
              ))}
            </div>
          )}

          {/* Quantity + Add to Cart */}
          <div className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="storefront-control-frame inline-flex h-10 items-center justify-between px-1 sm:w-32">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  <Minus className="size-3.5" />
                </Button>
                <span className="text-sm font-medium tabular-nums">
                  {quantity}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Increase quantity"
                  disabled={quantity >= MAX_ITEM_QUANTITY}
                  onClick={() =>
                    setQuantity((q) => Math.min(MAX_ITEM_QUANTITY, q + 1))
                  }
                >
                  <Plus className="size-3.5" />
                </Button>
              </div>

              <Button
                type="button"
                size="lg"
                disabled={!isAvailable || !selectedVariant?.id}
                onClick={handleAddToCart}
                className="h-10 flex-1 gap-2"
              >
                {!selectedVariant ? (
                  "Unavailable"
                ) : isAvailable ? (
                  <>
                    <ShoppingBag className="size-4" />
                    Add to Bag
                  </>
                ) : (
                  "Sold Out"
                )}
              </Button>
            </div>

            <WishlistButton
              productId={product.id}
              productTitle={product.title}
              variant="full"
              className="w-full"
            />
          </div>

          <Card size="sm" className="storefront-surface-subtle shadow-none">
            <CardContent className="grid grid-cols-1 gap-3 text-xs text-muted-foreground sm:grid-cols-2">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="size-4 shrink-0 text-foreground" />
                <span>Secure checkout via Stripe</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Truck className="size-4 shrink-0 text-foreground" />
                <span>
                  Free shipping above{" "}
                  {formatMoney({
                    amount: FREE_SHIPPING_THRESHOLD,
                    currencyCode: STORE_CURRENCY,
                  })}
                </span>
              </div>
            </CardContent>
          </Card>

          {product.description && (
            <div className="space-y-2 pt-2">
              <h2 className="storefront-heading text-sm font-semibold">
                Description
              </h2>
              <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                {product.description}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
