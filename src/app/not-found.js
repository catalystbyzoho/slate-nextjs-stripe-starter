import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="storefront-container storefront-section flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="storefront-kicker">404</p>
      <h1 className="storefront-heading mt-2 text-3xl font-semibold">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        The product or page you are looking for does not exist or has been
        moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className={buttonVariants()}>
          Back to Home
        </Link>
      </div>
    </div>
  );
}
