import Link from "next/link";
import { Package } from "lucide-react";
import {
  DEFAULT_PRODUCTS,
  filterAndSortProducts,
} from "@/lib/catalog";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ProductCard } from "@/components/product/ProductCard";

export default async function HomePage({ searchParams }) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = typeof resolvedParams?.q === "string" ? resolvedParams.q : "";
  const products = filterAndSortProducts(DEFAULT_PRODUCTS, {
    query,
    sort: "CREATED_AT",
  });

  return (
    <div className="storefront-container py-8 sm:py-12">
      {!query.trim() ? (
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <p className="storefront-kicker">Curated Everyday Objects</p>
            <h1 className="storefront-heading text-2xl font-semibold sm:text-3xl">
              Products
            </h1>
            <p className="max-w-xl text-sm text-muted-foreground">
              Thoughtfully crafted desk, travel, and home essentials with complimentary shipping on orders over ₹999.
            </p>
          </div>
          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {products.length} {products.length === 1 ? "item" : "items"}
          </p>
        </div>
      ) : (
        <div className="mb-6 flex items-center justify-between gap-4 border-b border-border/70 pb-4">
          <h1 className="storefront-heading text-xl font-semibold sm:text-2xl">
            Results for &ldquo;{query.trim()}&rdquo;
          </h1>
          <Link
            href="/"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
            })}
          >
            Clear Search
          </Link>
        </div>
      )}

      {products.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              eager={index < 4}
            />
          ))}
        </div>
      ) : (
        <Empty className="border py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Package />
            </EmptyMedia>
            <EmptyTitle>No products found</EmptyTitle>
            <EmptyDescription>
              {query.trim()
                ? "Try a different search term or clear your search."
                : "Check back shortly for newly added catalog items."}
            </EmptyDescription>
          </EmptyHeader>
          {query.trim() && (
            <EmptyContent>
              <Link href="/" className={buttonVariants({ variant: "outline" })}>
                Show All Products
              </Link>
            </EmptyContent>
          )}
        </Empty>
      )}
    </div>
  );
}
