import Link from "next/link";

export function SiteFooter({ shopName = "Store" }) {
  return (
    <footer className="storefront-surface-footer border-t border-border/80">
      <div className="storefront-container flex flex-col items-start justify-between gap-4 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="font-medium text-foreground/90">{shopName}</p>
          <p>
            &copy; {new Date().getFullYear()} {shopName}. Encrypted Stripe Checkout &bull; Server-Verified Orders.
          </p>
        </div>
        <nav aria-label="Footer" className="flex items-center gap-6">
          <Link href="/" className="transition-colors hover:text-foreground">
            Products
          </Link>
          <Link
            href="/wishlist"
            className="transition-colors hover:text-foreground"
          >
            Wishlist
          </Link>
          <Link
            href="/checkout"
            className="transition-colors hover:text-foreground"
          >
            Checkout
          </Link>
        </nav>
      </div>
    </footer>
  );
}
