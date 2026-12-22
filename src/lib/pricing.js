import { DEFAULT_PRODUCTS, STORE_CURRENCY } from "@/lib/catalog";

export const FREE_SHIPPING_THRESHOLD = 999;
export const STANDARD_SHIPPING_FEE = 99;
export const MAX_ITEM_QUANTITY = 99;
export const MAX_LINE_ITEMS = 100;

/**
 * Build fast lookup maps from the authoritative product catalog.
 */
function buildVariantIndex(catalogProducts = DEFAULT_PRODUCTS) {
  const map = new Map();
  for (const product of catalogProducts) {
    for (const variant of product.variants || []) {
      map.set(variant.id, { product, variant });
    }
  }
  return map;
}

const DEFAULT_VARIANT_INDEX = buildVariantIndex(DEFAULT_PRODUCTS);

/**
 * Validate requested line items against the authoritative catalog and compute totals.
 * Never trusts prices or totals supplied by the client.
 */
export function calculateAuthoritativeCart(
  requestedItems = [],
  catalogProducts = DEFAULT_PRODUCTS
) {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    return {
      ok: false,
      error: "Your shopping bag is empty.",
      items: [],
    };
  }
  if (requestedItems.length > MAX_LINE_ITEMS) {
    return {
      ok: false,
      error: `Too many line items in a single order (maximum ${MAX_LINE_ITEMS}).`,
      items: [],
    };
  }

  const variantIndex =
    catalogProducts === DEFAULT_PRODUCTS
      ? DEFAULT_VARIANT_INDEX
      : buildVariantIndex(catalogProducts);
  const consolidated = new Map();

  for (const rawItem of requestedItems) {
    const variantId =
      typeof rawItem?.variantId === "string" ? rawItem.variantId.trim() : "";

    if (!variantId) {
      return {
        ok: false,
        error: "Invalid product variant identifier.",
        items: [],
      };
    }

    const entry = variantIndex.get(variantId);
    if (!entry) {
      return {
        ok: false,
        error: `Unknown product variant: ${variantId}`,
        items: [],
      };
    }

    const { product, variant } = entry;
    if (!product.availableForSale || !variant.availableForSale) {
      return {
        ok: false,
        error: `${product.title} (${variant.title}) is currently out of stock.`,
        items: [],
      };
    }

    const parsedQty = Number(rawItem?.quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 1 || parsedQty > MAX_ITEM_QUANTITY) {
      return {
        ok: false,
        error: `Quantity for ${product.title} must be between 1 and ${MAX_ITEM_QUANTITY}.`,
        items: [],
      };
    }

    const existingQty = consolidated.get(variantId)?.quantity || 0;
    const nextQty = existingQty + parsedQty;
    if (nextQty > MAX_ITEM_QUANTITY) {
      return {
        ok: false,
        error: `Maximum quantity per item is ${MAX_ITEM_QUANTITY}.`,
        items: [],
      };
    }

    consolidated.set(variantId, {
      product,
      variant,
      quantity: nextQty,
    });
  }

  let subtotalAmount = 0;
  let totalQuantity = 0;
  const resolvedItems = [];

  for (const { product, variant, quantity } of consolidated.values()) {
    const unitPrice = Number(variant.price.amount);
    const lineTotal = unitPrice * quantity;
    subtotalAmount += lineTotal;
    totalQuantity += quantity;

    resolvedItems.push({
      id: variant.id,
      productId: product.id,
      variantId: variant.id,
      handle: product.handle,
      title: product.title,
      variantTitle: variant.title,
      quantity,
      unitPrice,
      lineTotal,
      currencyCode: variant.price.currencyCode || STORE_CURRENCY,
      image: variant.image || product.featuredImage || product.images?.[0] || null,
    });
  }

  const shippingAmount =
    subtotalAmount === 0 || subtotalAmount >= FREE_SHIPPING_THRESHOLD
      ? 0
      : STANDARD_SHIPPING_FEE;
  const totalAmount = subtotalAmount + shippingAmount;
  const amountInPaise = Math.round(totalAmount * 100);

  return {
    ok: true,
    currencyCode: STORE_CURRENCY,
    totalQuantity,
    subtotalAmount,
    shippingAmount,
    totalAmount,
    amountInPaise,
    items: resolvedItems,
  };
}
