# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0]

### Added
- Next.js storefront for Catalyst Slate with a sample catalog and original SVG product illustrations.
- Stripe-hosted Checkout with server-calculated prices, signed webhook reconciliation, and private, non-cacheable receipts restricted to the checkout session.
- Shared Redis required in production for order records, payment locks, and rate limiting. Order records omit customer contact and address details.
