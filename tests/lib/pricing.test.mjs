import test from "node:test";
import assert from "node:assert/strict";
import {
  FREE_SHIPPING_THRESHOLD,
  MAX_ITEM_QUANTITY,
  MAX_LINE_ITEMS,
  STANDARD_SHIPPING_FEE,
  calculateAuthoritativeCart,
} from "../../src/lib/pricing.js";

test("calculateAuthoritativeCart rejects empty, non-array, and oversized line item arrays", () => {
  assert.equal(calculateAuthoritativeCart([]).ok, false);
  assert.equal(calculateAuthoritativeCart(null).ok, false);
  assert.equal(calculateAuthoritativeCart({}).ok, false);

  const tooMany = Array.from({ length: MAX_LINE_ITEMS + 1 }, () => ({
    variantId: "var_riser_standard",
    quantity: 1,
  }));
  const overLimit = calculateAuthoritativeCart(tooMany);
  assert.equal(overLimit.ok, false);
  assert.match(overLimit.error, /maximum 100/i);
});

test("calculateAuthoritativeCart rejects missing, unknown, or out-of-stock variants", () => {
  assert.equal(calculateAuthoritativeCart([{ variantId: "", quantity: 1 }]).ok, false);
  assert.equal(calculateAuthoritativeCart([{ variantId: 123, quantity: 1 }]).ok, false);
  assert.equal(calculateAuthoritativeCart([{ variantId: "var_does_not_exist", quantity: 1 }]).ok, false);

  // Sold-out variant in catalog
  const soldOutThrow = calculateAuthoritativeCart([{ variantId: "var_throw_oversized", quantity: 1 }]);
  assert.equal(soldOutThrow.ok, false);
  assert.match(soldOutThrow.error, /out of stock/i);

  // Product-level availableForSale === false even if variant is true
  const customCatalog = [
    {
      id: "prod_disabled",
      handle: "disabled",
      title: "Disabled Item",
      availableForSale: false,
      variants: [
        {
          id: "var_disabled",
          title: "Default",
          availableForSale: true,
          price: { amount: "500", currencyCode: "INR" },
        },
      ],
    },
  ];
  assert.equal(
    calculateAuthoritativeCart([{ variantId: "var_disabled", quantity: 1 }], customCatalog).ok,
    false
  );
});

test("calculateAuthoritativeCart rejects invalid, non-integer, and overflowing quantities", () => {
  for (const badQty of [0, -1, 1.5, Number.NaN, Infinity, "abc", null, MAX_ITEM_QUANTITY + 1]) {
    const res = calculateAuthoritativeCart([{ variantId: "var_riser_standard", quantity: badQty }]);
    assert.equal(res.ok, false, `Expected quantity ${String(badQty)} to fail`);
  }

  // Consolidation across duplicate variant lines must enforce MAX_ITEM_QUANTITY
  const combinedOverflow = calculateAuthoritativeCart([
    { variantId: "var_riser_standard", quantity: 60 },
    { variantId: "var_riser_standard", quantity: 40 },
  ]);
  assert.equal(combinedOverflow.ok, false);
  assert.match(combinedOverflow.error, /maximum quantity/i);
});

test("calculateAuthoritativeCart consolidates duplicate lines, ignores tampered prices, and computes shipping thresholds", () => {
  // Tampered client price/total must be completely ignored
  const res = calculateAuthoritativeCart([
    { variantId: "  var_riser_standard ", quantity: 1, price: 1, total: 1 },
    { variantId: "var_riser_standard", quantity: 2, unitPrice: 0 },
  ]);
  assert.equal(res.ok, true);
  assert.equal(res.totalQuantity, 3);
  assert.equal(res.items.length, 1);
  assert.equal(res.items[0].unitPrice, 5499);
  assert.equal(res.subtotalAmount, 16497);
  assert.equal(res.shippingAmount, 0);
  assert.equal(res.totalAmount, 16497);
  assert.equal(res.amountInPaise, 1649700);

  // Shipping fee threshold boundaries using custom catalog
  const thresholdCatalog = [
    {
      id: "p_low",
      handle: "low",
      title: "Low Item",
      availableForSale: true,
      variants: [
        {
          id: "v_998",
          title: "998",
          availableForSale: true,
          price: { amount: String(FREE_SHIPPING_THRESHOLD - 1), currencyCode: "INR" },
        },
        {
          id: "v_999",
          title: "999",
          availableForSale: true,
          price: { amount: String(FREE_SHIPPING_THRESHOLD), currencyCode: "INR" },
        },
        {
          id: "v_decimal",
          title: "Decimal",
          availableForSale: true,
          price: { amount: "100.555", currencyCode: "INR" },
        },
      ],
    },
  ];

  const below = calculateAuthoritativeCart([{ variantId: "v_998", quantity: 1 }], thresholdCatalog);
  assert.equal(below.ok, true);
  assert.equal(below.shippingAmount, STANDARD_SHIPPING_FEE);
  assert.equal(below.totalAmount, FREE_SHIPPING_THRESHOLD - 1 + STANDARD_SHIPPING_FEE);

  const exact = calculateAuthoritativeCart([{ variantId: "v_999", quantity: 1 }], thresholdCatalog);
  assert.equal(exact.ok, true);
  assert.equal(exact.shippingAmount, 0);
  assert.equal(exact.totalAmount, FREE_SHIPPING_THRESHOLD);

  const decimal = calculateAuthoritativeCart([{ variantId: "v_decimal", quantity: 1 }], thresholdCatalog);
  assert.equal(decimal.ok, true);
  assert.equal(decimal.amountInPaise, Math.round((100.555 + STANDARD_SHIPPING_FEE) * 100));

  // Boundary: exact MAX_LINE_ITEMS (100) and MAX_ITEM_QUANTITY (99) and numeric string quantity
  const maxLines = Array.from({ length: MAX_LINE_ITEMS }, (_, idx) => ({
    variantId: idx === 0 ? "var_riser_standard" : "var_riser_wide",
    quantity: idx === 0 ? "1" : 1,
  }));
  // 1 * 2199 + 99 * 2699 = 269400 > 99? Wait: 99 of var_deskmat_large is within MAX_ITEM_QUANTITY!
  const boundaryOk = calculateAuthoritativeCart(maxLines);
  assert.equal(boundaryOk.ok, true);
  assert.equal(boundaryOk.totalQuantity, 100);

  const exactMaxQty = calculateAuthoritativeCart([
    { variantId: "var_riser_standard", quantity: MAX_ITEM_QUANTITY },
  ]);
  assert.equal(exactMaxQty.ok, true);
  assert.equal(exactMaxQty.totalQuantity, MAX_ITEM_QUANTITY);

  // Empty catalog rejects any variant
  assert.equal(
    calculateAuthoritativeCart([{ variantId: "var_riser_standard", quantity: 1 }], []).ok,
    false
  );
});
