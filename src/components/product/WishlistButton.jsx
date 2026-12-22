"use client";

import { Heart } from "lucide-react";
import { useWishlist } from "@/components/cart/CartProvider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function WishlistButton({
  productId,
  productTitle = "product",
  variant = "icon",
  className,
}) {
  const { isHydrated, isWishlisted, toggleWishlist } = useWishlist();
  const saved = isHydrated && isWishlisted(productId);

  if (variant === "full") {
    return (
      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={() => toggleWishlist(productId)}
        aria-pressed={saved}
        className={cn("h-10 gap-2", className)}
      >
        <Heart
          className={cn(
            "size-4 transition-colors",
            saved ? "fill-destructive text-destructive" : ""
          )}
        />
        <span>{saved ? "Saved to Wishlist" : "Save to Wishlist"}</span>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="icon-sm"
      onClick={() => toggleWishlist(productId)}
      aria-label={
        saved
          ? `Remove ${productTitle} from wishlist`
          : `Save ${productTitle} to wishlist`
      }
      aria-pressed={saved}
      className={cn(
        "rounded-full bg-background/90 shadow-xs backdrop-blur-xs hover:bg-background",
        className
      )}
    >
      <Heart
        className={cn(
          "size-4 transition-colors",
          saved ? "fill-destructive text-destructive" : "text-foreground"
        )}
      />
    </Button>
  );
}
