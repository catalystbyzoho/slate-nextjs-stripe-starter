"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

export default function GlobalError({ reset }) {
  return (
    <div className="storefront-container storefront-section flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="storefront-kicker">Storefront Notice</p>
      <h1 className="storefront-heading mt-2 text-2xl font-semibold sm:text-3xl">
        Something went wrong loading the store
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        We couldn&apos;t complete your request right now. Please try again in a
        moment.
      </p>
      <div className="mt-6 flex gap-3">
        <Button type="button" onClick={() => reset?.()}>
          Try Again
        </Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Return Home
        </Link>
      </div>
    </div>
  );
}
