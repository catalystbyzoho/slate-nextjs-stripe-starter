import test from "node:test";
import assert from "node:assert/strict";
import { formatMoney, stripHtml } from "../../src/lib/format.js";
import { cn } from "../../src/lib/utils.js";

test("formatMoney handles missing, null, undefined, and NaN amounts", () => {
  assert.equal(formatMoney(null), "");
  assert.equal(formatMoney(undefined), "");
  assert.equal(formatMoney({}), "");
  assert.equal(formatMoney({ amount: undefined, currencyCode: "INR" }), "");
  assert.equal(formatMoney({ amount: null, currencyCode: "INR" }), "");
  assert.equal(formatMoney({ amount: "not-a-number", currencyCode: "INR" }), "");
  assert.equal(formatMoney({ amount: Number.NaN, currencyCode: "INR" }), "");
});

test("formatMoney formats INR integers and decimals using en-IN grouping", () => {
  assert.equal(formatMoney({ amount: 999, currencyCode: "INR" }), "₹999");
  assert.equal(formatMoney({ amount: "8499", currencyCode: "INR" }), "₹8,499");
  assert.equal(formatMoney({ amount: 123456, currencyCode: "INR" }), "₹1,23,456");
  assert.equal(formatMoney({ amount: 0, currencyCode: "INR" }), "₹0");
  assert.equal(formatMoney({ amount: 99.5, currencyCode: "INR" }), "₹99.50");
  assert.equal(formatMoney({ amount: 1299.25, currencyCode: "INR" }), "₹1,299.25");
  assert.equal(formatMoney({ amount: -450, currencyCode: "INR" }), "-₹450");
});

test("formatMoney defaults to INR when currencyCode is omitted and supports non-INR currencies", () => {
  assert.equal(formatMoney({ amount: 1500 }), "₹1,500");
  assert.equal(formatMoney({ amount: 1500, currencyCode: "USD" }), "$1,500");
  assert.equal(formatMoney({ amount: 19.99, currencyCode: "USD" }), "$19.99");
});

test("formatMoney falls back gracefully when currencyCode is invalid", () => {
  assert.equal(
    formatMoney({ amount: 250, currencyCode: "INVALID_CURRENCY" }),
    "INVALID_CURRENCY 250.00"
  );
});

test("stripHtml removes HTML tags and collapses whitespace", () => {
  assert.equal(stripHtml(""), "");
  assert.equal(stripHtml(null), "");
  assert.equal(stripHtml(undefined), "");
  assert.equal(stripHtml("Plain text"), "Plain text");
  assert.equal(
    stripHtml("<p>Hello <strong>world</strong><br/>from   <em>Shop</em>!</p>"),
    "Hello world from Shop !"
  );
  assert.equal(stripHtml("   <div>  Line 1\n\tLine 2  </div>  "), "Line 1 Line 2");
});

test("cn merges Tailwind utility classes and ignores falsy values", () => {
  assert.equal(cn("px-2 py-1", "px-4"), "py-1 px-4");
  assert.equal(cn("text-sm", false && "hidden", undefined, null, "font-medium"), "text-sm font-medium");
});
