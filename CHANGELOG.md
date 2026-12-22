# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- Hosted checkout, order reconciliation, and rate limiting require shared Redis in production.
- Receipt responses are private and non-cacheable, and order records no longer retain customer details.
- Replaced the sample catalog's product photos with original SVG illustrations.

### Removed
- Removed the Groq shopping assistant and its API route.

## [1.1.0] - 2026-12-11

### Added
- Stripe Checkout Sessions (`POST /api/stripe/create-checkout-session`), signed webhook reconciliation (`POST /api/stripe/webhook`), and server-side session verification (`GET /api/stripe/session-status`).
- Groq-powered AI Shopping Assistant (`POST /api/assistant`, `src/lib/assistant.js`, `src/lib/assistant-search.js`, `src/components/assistant/ShoppingAssistant.jsx`) with deterministic function calling (`searchProducts`, `filterProducts`, `getProductDetails`, `compareProducts`, `recommendProducts`), interactive product cards, and quick Add-to-Bag actions.
- Rate-limiting test suite (`tests/lib/rate-limit.test.mjs`), assistant search & API route test suites (`tests/lib/assistant-search.test.mjs`, `tests/api/assistant-route.test.mjs`), and Stripe route edge-case tests (`tests/api/stripe-routes.test.mjs`).

### Changed
- Replaced the Razorpay integration and catalog with Stripe Checkout, a new 8-product catalog (`src/lib/catalog.js`) with real studio product photography, and a minimal monochrome storefront UI.
- Removed the separate `/products` page so `/` displays the product grid directly, and condensed `README.md`.

### Removed
- Removed the `razorpay` SDK, `/api/razorpay/*` routes, and Razorpay utilities/tests.

## [1.0.0] - 2026-12-07

### Added
- Initial Next.js App Router e-commerce storefront, durable order store (`src/lib/order-store.js`), authoritative cart pricing (`src/lib/pricing.js`), and CI workflow (`.github/workflows/ci.yml`).
