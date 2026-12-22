import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
  STORE_CURRENCY,
  filterAndSortProducts,
  findVariantById,
  getProductByHandleFromList,
  getRecommendationsForProduct,
} from "../../src/lib/catalog.js";

test("catalog structural invariants: unique IDs, valid images, and accurate compareAtPriceRange", () => {
  assert.equal(STORE_CURRENCY, "INR");
  assert.equal(DEFAULT_CATEGORIES.length, 4);
  assert.equal(DEFAULT_PRODUCTS.length, 8);

  const categoryHandles = new Set(DEFAULT_CATEGORIES.map((c) => c.handle));
  const productIds = new Set();
  const productHandles = new Set();
  const variantIds = new Set();
  const featuredIllustrations = new Set();

  for (const product of DEFAULT_PRODUCTS) {
    assert.ok(!productIds.has(product.id), `Duplicate product id: ${product.id}`);
    productIds.add(product.id);

    assert.ok(!productHandles.has(product.handle), `Duplicate handle: ${product.handle}`);
    productHandles.add(product.handle);

    for (const handle of product.categoryHandles || []) {
      assert.ok(categoryHandles.has(handle), `Unknown category handle: ${handle}`);
    }

    assert.ok(product.variants.length > 0, `Product ${product.id} has no variants`);

    const featuredUrl = product.featuredImage.url;
    assert.match(featuredUrl, /^\/images\/products\/[a-z-]+\.svg$/);
    assert.ok(fs.existsSync(path.join(process.cwd(), "public", featuredUrl)));
    assert.ok(!featuredIllustrations.has(featuredUrl), `Shared featured image: ${featuredUrl}`);
    featuredIllustrations.add(featuredUrl);

    let hasVariantDiscount = false;
    for (const variant of product.variants) {
      assert.ok(!variantIds.has(variant.id), `Duplicate variant id: ${variant.id}`);
      variantIds.add(variant.id);
      assert.ok(Number(variant.price.amount) > 0);
      if (variant.compareAtPrice) {
        hasVariantDiscount = true;
        assert.ok(
          Number(variant.compareAtPrice.amount) > Number(variant.price.amount),
          `compareAtPrice should exceed price on ${variant.id}`
        );
      }
      if (variant.image?.url?.startsWith("/images/")) {
        const diskPath = path.join(process.cwd(), "public", variant.image.url);
        assert.ok(fs.existsSync(diskPath), `Missing image asset: ${diskPath}`);
      }
    }

    if (hasVariantDiscount) {
      assert.ok(product.compareAtPriceRange, `${product.id} should define compareAtPriceRange`);
    } else {
      assert.equal(
        product.compareAtPriceRange,
        null,
        `${product.id} has no discounted variants so compareAtPriceRange must be null`
      );
    }

    const prices = product.variants.map((v) => Number(v.price.amount));
    assert.equal(Number(product.priceRange.minVariantPrice.amount), Math.min(...prices));
    assert.equal(Number(product.priceRange.maxVariantPrice.amount), Math.max(...prices));

    for (const img of product.images || []) {
      if (img.url?.startsWith("/images/")) {
        const diskPath = path.join(process.cwd(), "public", img.url);
        assert.ok(fs.existsSync(diskPath), `Missing product image: ${diskPath}`);
      }
    }
  }
});

test("filterAndSortProducts handles categories case-insensitively, 'all', queries, and does not mutate input", () => {
  const originalCopy = [...DEFAULT_PRODUCTS];

  const allDefault = filterAndSortProducts();
  assert.equal(allDefault.length, DEFAULT_PRODUCTS.length);
  assert.deepEqual(DEFAULT_PRODUCTS, originalCopy);

  const allKeyword = filterAndSortProducts(DEFAULT_PRODUCTS, { category: "ALL" });
  assert.equal(allKeyword.length, DEFAULT_PRODUCTS.length);

  const audioUpper = filterAndSortProducts(DEFAULT_PRODUCTS, { category: "  LIGHTING-POWER " });
  assert.ok(audioUpper.length > 0);
  assert.ok(audioUpper.every((p) => p.categoryHandles.includes("lighting-power")));

  const unknownCat = filterAndSortProducts(DEFAULT_PRODUCTS, { category: "nonexistent" });
  assert.equal(unknownCat.length, 0);

  // Search matches across title, vendor, tags, productType
  const byTag = filterAndSortProducts(DEFAULT_PRODUCTS, { query: "  usb-c " });
  assert.equal(byTag.length, 1);
  assert.equal(byTag[0].id, "prod_gan_charging_station");

  const combined = filterAndSortProducts(DEFAULT_PRODUCTS, {
    category: "home-objects",
    query: "merino",
  });
  assert.equal(combined.length, 1);
  assert.equal(combined[0].id, "prod_merino_throw");
});

test("filterAndSortProducts supports all sort modes", () => {
  const asc = filterAndSortProducts(DEFAULT_PRODUCTS, { sort: "PRICE_ASC" });
  for (let i = 1; i < asc.length; i++) {
    assert.ok(
      Number(asc[i - 1].priceRange.minVariantPrice.amount) <=
        Number(asc[i].priceRange.minVariantPrice.amount)
    );
  }

  const desc = filterAndSortProducts(DEFAULT_PRODUCTS, { sort: "PRICE_DESC" });
  for (let i = 1; i < desc.length; i++) {
    assert.ok(
      Number(desc[i - 1].priceRange.minVariantPrice.amount) >=
        Number(desc[i].priceRange.minVariantPrice.amount)
    );
  }

  const bestSelling = filterAndSortProducts(DEFAULT_PRODUCTS, { sort: "BEST_SELLING" });
  for (let i = 1; i < bestSelling.length; i++) {
    assert.ok((bestSelling[i - 1].bestsellerScore || 0) >= (bestSelling[i].bestsellerScore || 0));
  }

  const byTitle = filterAndSortProducts(DEFAULT_PRODUCTS, { sort: "TITLE" });
  for (let i = 1; i < byTitle.length; i++) {
    assert.ok(byTitle[i - 1].title.localeCompare(byTitle[i].title) <= 0);
  }

  const createdAt = filterAndSortProducts(DEFAULT_PRODUCTS, { sort: "CREATED_AT" });
  const fallbackSort = filterAndSortProducts(DEFAULT_PRODUCTS, { sort: "UNKNOWN_SORT" });
  assert.deepEqual(
    createdAt.map((p) => p.id),
    fallbackSort.map((p) => p.id)
  );
});

test("getProductByHandleFromList, getRecommendationsForProduct, and findVariantById handle valid and edge inputs", () => {
  assert.equal(getProductByHandleFromList(""), null);
  assert.equal(getProductByHandleFromList(null), null);
  assert.equal(getProductByHandleFromList("missing-handle"), null);
  assert.equal(
    getProductByHandleFromList("arc-led-task-lamp")?.id,
    "prod_arc_desk_lamp"
  );

  assert.deepEqual(getRecommendationsForProduct(null), []);
  const target = DEFAULT_PRODUCTS[0];
  const recs = getRecommendationsForProduct(target, DEFAULT_PRODUCTS, 3);
  assert.equal(recs.length, 3);
  assert.ok(recs.every((p) => p.id !== target.id));

  assert.equal(findVariantById(""), null);
  assert.equal(findVariantById(null), null);
  assert.equal(findVariantById("var_unknown"), null);
  const found = findVariantById("var_throw_oversized");
  assert.equal(found?.product.id, "prod_merino_throw");
  assert.equal(found?.variant.availableForSale, false);
});
