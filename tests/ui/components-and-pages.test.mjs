import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { DEFAULT_PRODUCTS } from "../../src/lib/catalog.js";
import HomePage from "../../src/app/page.js";
import Loading from "../../src/app/loading.js";
import NotFound from "../../src/app/not-found.js";
import GlobalError from "../../src/app/error.js";
import ProductDetailPage, {
  generateMetadata as generateProductMetadata,
  generateStaticParams as generateProductStaticParams,
} from "../../src/app/products/[handle]/page.js";
import CheckoutPage from "../../src/app/checkout/page.js";
import OrderSuccessPage from "../../src/app/order-success/page.js";
import WishlistPage from "../../src/app/wishlist/page.js";
import { CartProvider, useCart } from "../../src/components/cart/CartProvider.jsx";
import { CartDrawer } from "../../src/components/cart/CartDrawer.jsx";
import { SiteHeader } from "../../src/components/layout/SiteHeader.jsx";
import { SiteFooter } from "../../src/components/layout/SiteFooter.jsx";
import {
  ThemeToggle,
  applyThemeToDocument,
} from "../../src/components/layout/ThemeToggle.jsx";
import { ProductCard } from "../../src/components/product/ProductCard.jsx";
import { ProductDetailsClient } from "../../src/components/product/ProductDetailsClient.jsx";
import { ProductGallery } from "../../src/components/product/ProductGallery.jsx";
import { ProductSortSelect } from "../../src/components/product/ProductSortSelect.jsx";
import { WishlistButton } from "../../src/components/product/WishlistButton.jsx";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../../src/components/ui/pagination.jsx";
import { ToggleGroup, ToggleGroupItem } from "../../src/components/ui/toggle-group.jsx";

function renderWithCart(element) {
  return renderToStaticMarkup(React.createElement(CartProvider, null, element));
}

test("HomePage, Loading, NotFound, and GlobalError render expected content", async () => {
  const homeElement = await HomePage({ searchParams: Promise.resolve({}) });
  const homeHtml = renderWithCart(homeElement);
  assert.match(homeHtml, /Products/);
  assert.match(homeHtml, /Arc LED Task Lamp/);

  const loadingHtml = renderToStaticMarkup(React.createElement(Loading));
  assert.match(loadingHtml, /animate-pulse|data-slot="skeleton"/);

  const notFoundHtml = renderToStaticMarkup(React.createElement(NotFound));
  assert.match(notFoundHtml, /404/);
  assert.match(notFoundHtml, /Page not found/);

  const errorHtml = renderToStaticMarkup(
    React.createElement(GlobalError, { reset: () => {} })
  );
  assert.match(errorHtml, /Try Again/);
  assert.match(errorHtml, /Return Home/);
});

test("ProductDetailPage generateStaticParams, generateMetadata, and rendering cover valid and missing handles", async () => {
  const paramsList = generateProductStaticParams();
  assert.equal(paramsList.length, DEFAULT_PRODUCTS.length);
  assert.ok(paramsList.some((p) => p.handle === "arc-led-task-lamp"));

  const foundMeta = await generateProductMetadata({
    params: Promise.resolve({ handle: "arc-led-task-lamp" }),
  });
  assert.match(foundMeta.title, /Arc LED Task Lamp/);

  const missingMeta = await generateProductMetadata({
    params: Promise.resolve({ handle: "does-not-exist" }),
  });
  assert.equal(missingMeta.title, "Product Not Found");

  const detailElement = await ProductDetailPage({
    params: Promise.resolve({ handle: "arc-led-task-lamp" }),
  });
  const detailHtml = renderWithCart(detailElement);
  assert.match(detailHtml, /Arc LED Task Lamp/);
  assert.match(detailHtml, /You May Also Like/);
  assert.match(detailHtml, /Free shipping above ₹999/);

  await assert.rejects(
    () =>
      ProductDetailPage({
        params: Promise.resolve({ handle: "nonexistent-product" }),
      }),
    (err) => err.digest === "NEXT_NOT_FOUND"
  );
});

test("ProductDetailsClient handles in-stock, sold-out, and missing-variant states", () => {
  const hoodie = DEFAULT_PRODUCTS.find((p) => p.id === "prod_merino_throw");
  const hoodieHtml = renderWithCart(
    React.createElement(ProductDetailsClient, { product: hoodie })
  );
  assert.match(hoodieHtml, /Woven Merino Wool Throw/);
  assert.match(hoodieHtml, /Add to Bag/);

  const soldOutProduct = {
    ...hoodie,
    availableForSale: false,
  };
  const soldOutHtml = renderWithCart(
    React.createElement(ProductDetailsClient, { product: soldOutProduct })
  );
  assert.match(soldOutHtml, /Sold Out/);

  const noVariantsProduct = {
    ...hoodie,
    variants: [],
  };
  const unavailHtml = renderWithCart(
    React.createElement(ProductDetailsClient, { product: noVariantsProduct })
  );
  assert.match(unavailHtml, /Unavailable/);
});

test("ProductCard renders sale badge only when compareAtPrice > minPrice and handles null product", () => {
  assert.equal(renderWithCart(React.createElement(ProductCard, { product: null })), "");

  const saleProduct = DEFAULT_PRODUCTS.find((p) => p.id === "prod_arc_desk_lamp");
  const saleHtml = renderWithCart(React.createElement(ProductCard, { product: saleProduct }));
  assert.match(saleHtml, /Sale/);
  assert.match(saleHtml, /bg-primary/);
  assert.match(saleHtml, /px-2/);

  const nonSaleProduct = DEFAULT_PRODUCTS.find((p) => p.id === "prod_gan_charging_station");
  const nonSaleHtml = renderWithCart(
    React.createElement(ProductCard, { product: nonSaleProduct })
  );
  assert.doesNotMatch(nonSaleHtml, />Sale</);
});

test("PaginationLink uses Next Link hrefs and ToggleGroupItem uses aria-pressed utility classes", () => {
  const pagHtml = renderToStaticMarkup(
    React.createElement(
      Pagination,
      null,
      React.createElement(
        PaginationContent,
        null,
        React.createElement(
          PaginationItem,
          null,
          React.createElement(PaginationPrevious, { href: "/products?page=1" })
        ),
        React.createElement(
          PaginationItem,
          null,
          React.createElement(PaginationLink, { href: "/products?page=2", isActive: true }, "2")
        ),
        React.createElement(
          PaginationItem,
          null,
          React.createElement(PaginationNext, { href: "/products?page=3" })
        )
      )
    )
  );
  assert.match(pagHtml, /href="\/products\?page=1"/);
  assert.match(pagHtml, /href="\/products\?page=2"/);
  assert.match(pagHtml, /aria-current="page"/);
  assert.match(pagHtml, /href="\/products\?page=3"/);

  const toggleHtml = renderToStaticMarkup(
    React.createElement(
      ToggleGroup,
      { defaultValue: ["M"] },
      React.createElement(ToggleGroupItem, { value: "M" }, "M")
    )
  );
  assert.match(toggleHtml, /aria-pressed:bg-muted/);
  assert.doesNotMatch(toggleHtml, /data-\[state=on\]/);
});

test("useCart throws outside CartProvider and core storefront pages/layout components render cleanly on SSR", () => {
  function OrphanConsumer() {
    useCart();
    return null;
  }
  assert.throws(
    () => renderToStaticMarkup(React.createElement(OrphanConsumer)),
    /useCart must be used within a CartProvider/
  );

  const headerHtml = renderWithCart(React.createElement(SiteHeader, { shopName: "Shop" }));
  assert.match(headerHtml, /aria-label="Open navigation menu"/);
  assert.match(headerHtml, /aria-label="Open shopping bag \(0 items\)"/);
  assert.match(headerHtml, /aria-label="Switch to light theme"/);
  assert.match(headerHtml, /Home/);

  const toggleHtml = renderToStaticMarkup(React.createElement(ThemeToggle));
  assert.match(toggleHtml, /aria-pressed="true"/);

  const prevDocument = globalThis.document;
  try {
    const classes = new Set(["dark"]);
    globalThis.document = {
      documentElement: {
        style: { colorScheme: "dark" },
        classList: {
          toggle(name, force) {
            if (force) classes.add(name);
            else classes.delete(name);
          },
        },
      },
    };
    applyThemeToDocument("light");
    assert.equal(classes.has("dark"), false);
    assert.equal(globalThis.document.documentElement.style.colorScheme, "light");

    applyThemeToDocument("dark");
    assert.equal(classes.has("dark"), true);
    assert.equal(globalThis.document.documentElement.style.colorScheme, "dark");
  } finally {
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }

  const footerHtml = renderToStaticMarkup(
    React.createElement(SiteFooter, { shopName: "Shop", shopDescription: "Test desc" })
  );
  assert.match(footerHtml, /Shop/);
  assert.match(footerHtml, /Stripe/);

  const drawerHtml = renderWithCart(React.createElement(CartDrawer));
  assert.equal(typeof drawerHtml, "string");

  const checkoutHtml = renderWithCart(React.createElement(CheckoutPage));
  assert.match(checkoutHtml, /Checkout/);

  const orderSuccessHtml = renderWithCart(React.createElement(OrderSuccessPage));
  assert.equal(typeof orderSuccessHtml, "string");

  const wishlistHtml = renderWithCart(React.createElement(WishlistPage));
  assert.match(wishlistHtml, /Wishlist/);
});

test("ProductGallery, WishlistButton, and ProductSortSelect handle empty, single, and multi-item props", () => {
  const emptyGallery = renderToStaticMarkup(
    React.createElement(ProductGallery, { images: [], title: "Empty Item" })
  );
  assert.match(emptyGallery, /storefront-media-frame/);
  assert.doesNotMatch(emptyGallery, /View image/);

  const multiGallery = renderToStaticMarkup(
    React.createElement(ProductGallery, {
      title: "Studio ANC",
      activeImageUrl: "/img2.jpg",
      images: [
        { url: "/img1.jpg", altText: "Front" },
        { url: "/img2.jpg", altText: "Side" },
      ],
    })
  );
  assert.match(multiGallery, /View image 1 of Studio ANC/);
  assert.match(multiGallery, /View image 2 of Studio ANC/);

  const iconWishlist = renderWithCart(
    React.createElement(WishlistButton, {
      productId: "prod_1",
      productTitle: "Test Mug",
    })
  );
  assert.match(iconWishlist, /aria-label="Save Test Mug to wishlist"/);
  assert.match(iconWishlist, /aria-pressed="false"/);

  const fullWishlist = renderWithCart(
    React.createElement(WishlistButton, {
      productId: "prod_1",
      productTitle: "Test Mug",
      variant: "full",
    })
  );
  assert.match(fullWishlist, /Save to Wishlist/);

  const sortHtml = renderToStaticMarkup(
    React.createElement(ProductSortSelect, {
      basePath: "/products",
      options: [
        { value: "CREATED_AT", label: "Newest" },
        { value: "PRICE_ASC", label: "Price: Low to High" },
      ],
      currentSort: "CREATED_AT",
    })
  );
  assert.match(sortHtml, /Sort by/);
  assert.match(sortHtml, /aria-label="Sort products"/);
});

test("HomePage handles search query filtering and empty search results", async () => {
  const filteredElement = await HomePage({
    searchParams: Promise.resolve({ q: "lamp" }),
  });
  const filteredHtml = renderWithCart(filteredElement);
  assert.match(filteredHtml, /Results for/);
  assert.match(filteredHtml, /Arc LED Task Lamp/);
  assert.match(filteredHtml, /Clear Search/);

  const emptyElement = await HomePage({
    searchParams: Promise.resolve({ q: "zzz_nonexistent_product_zzz" }),
  });
  const emptyHtml = renderWithCart(emptyElement);
  assert.match(emptyHtml, /No products found/);
  assert.match(emptyHtml, /Show All Products/);
});
