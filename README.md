# Store — Stripe E-Commerce Storefront

This Next.js storefront uses Stripe-hosted Checkout with an included sample catalog.

## Quick Start (Stripe Test Mode)

Use **Node.js 22** and the Stripe CLI.

```bash
git clone https://github.com/catalystbyzoho/slate-nextjs-stripe-starter.git
cd slate-nextjs-stripe-starter
npm ci
cp .env.example .env.local
```

Add your Stripe **Test Mode** keys to `.env.local`:

```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
APP_BASE_URL=http://localhost:3000
```

Run `stripe listen` in one terminal and copy its signing secret to `.env.local`. Start `npm run dev` in a second terminal:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
npm run dev
```

For local checkout, `APP_BASE_URL` can be `http://localhost:3000`. If you change ports, update this value and the CLI forwarding target. Verify with `npm run lint && npm test && npm run build`; the build fetches Google Fonts.

## Deployment on Zoho Catalyst Slate

1. **Create a Catalyst Project:** Log in to the Zoho Catalyst Console and create a new project.
2. **Connect the Repository:** Link your GitHub repository to **Catalyst Slate**.
3. **Configure Build Settings:** Select **Next.js** as the framework, Node.js 22 as the runtime, `npm ci` as the install command, and `npm run build` as the build command.
4. **Configure Environment Variables:** In Slate's environment settings, set:
   - `STRIPE_SECRET_KEY` and the `STRIPE_WEBHOOK_SECRET` for the hosted endpoint
   - `APP_BASE_URL` (must be your `https://` Slate/custom domain URL)
   - `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, or `KV_REST_API_URL` and `KV_REST_API_TOKEN` (a complete pair is required in production for shared order state and rate limiting)
5. **Deploy & Verify:** Trigger the deployment, configure your Stripe Dashboard webhook endpoint (`https://<your-slate-url>/api/stripe/webhook`), and verify a Test Mode checkout and receipt refresh on `/order-success`.

**References:** [Catalyst Slate Docs](https://docs.catalyst.zoho.com/en/slate/) · [Git Repository Deployment Guide](https://docs.catalyst.zoho.com/en/slate/help/git-integration/deploy-from-public-repository/)

## Troubleshooting

| Issue | Cause | Fix |
| --- | --- | --- |
| **Pending receipt** | Payment is still settling or webhook delivery is delayed. | Refresh status in the checkout browser and check webhook delivery. |
| **Receipt access `403`** | The browser does not have a valid receipt cookie for this session. | Open the receipt in the browser that started checkout. The URL alone cannot grant access. |
| **Webhook signature `400`** | Missing `stripe-signature` or wrong `STRIPE_WEBHOOK_SECRET`. | Copy `whsec_...` from `stripe listen` or Stripe Dashboard into env vars and redeploy/restart. |

## Before Going Live

- Complete a Stripe Test Mode payment on a Slate development deployment. Confirm the hosted webhook delivers successfully and the receipt still loads in the originating browser after a process restart. Verify shared Redis is used by all instances.
- Use an HTTPS storefront origin and keep the Stripe and Redis secrets in server-side settings. Never commit credentials. See the [security policy](SECURITY.md).
- The sample catalog ships with original, self-contained SVG illustrations. They are demo artwork, not photographs or exact variant previews. Confirm redistribution rights for any images you add.
- The starter verifies payment; it does not persist shipping addresses for fulfillment. Connect an appropriate fulfillment system before accepting real orders.
- If upgrading an existing deployment, review older order records created before customer fields were removed. Decide how to expire or remove those records, including local store files or backups, in line with your retention policy.

## License

This template is licensed under the Apache License 2.0. See [LICENSE](LICENSE).
