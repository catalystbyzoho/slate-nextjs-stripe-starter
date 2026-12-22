import Image from "next/image";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { WishlistButton } from "@/components/product/WishlistButton";
import { formatMoney } from "@/lib/format";

export function ProductCard({ product, eager = false }) {

  if (!product) return null;

  const primaryImage = product.featuredImage || product.images?.[0];
  const minPrice = product.priceRange?.minVariantPrice;
  const compareAtPrice = product.compareAtPriceRange?.minVariantPrice;

  const isOnSale =
    compareAtPrice &&
    minPrice &&
    Number(compareAtPrice.amount) > Number(minPrice.amount);

  return (
    <Card className="group relative h-full gap-0 overflow-hidden border-border/80 py-0 shadow-(--storefront-shadow-card) transition-all duration-300 hover:border-foreground/25 hover:shadow-(--storefront-shadow-card-hover)">
      <div className="absolute top-3 right-3 z-10">
        <WishlistButton productId={product.id} productTitle={product.title} />
      </div>

      <Link
        href={`/products/${product.handle}`}
        className="flex h-full flex-col"
      >
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-(--storefront-surface-media)">
          {primaryImage?.url ? (
            <Image
              src={primaryImage.url}
              alt={primaryImage.altText || product.title}
              fill
              loading={eager ? "eager" : "lazy"}
              sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <ShoppingBag className="size-8 opacity-40" />
            </div>
          )}

          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {!product.availableForSale && (
              <Badge
                variant="secondary"
                className="bg-background/90 backdrop-blur-xs"
              >
                Sold out
              </Badge>
            )}
            {product.availableForSale && isOnSale && <Badge>Sale</Badge>}
          </div>
        </div>

        <CardContent className="flex flex-1 flex-col justify-between gap-2 px-(--card-spacing) py-(--card-spacing)">
          <div className="space-y-1">
            {(product.vendor || product.productType) && (
              <p className="storefront-kicker">
                {product.productType || product.vendor}
              </p>
            )}
            <CardTitle className="line-clamp-2 text-sm leading-snug transition-colors group-hover:text-primary group-hover:underline group-hover:underline-offset-4">
              {product.title}
            </CardTitle>
          </div>

          <div className="flex items-baseline gap-2 pt-1">
            <span className="text-sm font-semibold tabular-nums">
              {formatMoney(minPrice)}
            </span>
            {isOnSale && (
              <span className="text-xs text-muted-foreground line-through tabular-nums">
                {formatMoney(compareAtPrice)}
              </span>
            )}
          </div>
        </CardContent>
      </Link>
    </Card>
  );
}
