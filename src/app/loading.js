import { Skeleton } from "@/components/ui/skeleton";
import { ProductGridSkeleton } from "@/components/product/ProductGridSkeleton";

export default function Loading() {
  return (
    <div className="storefront-container storefront-section">
      <div className="space-y-8">
        <Skeleton className="h-10 w-64" />
        <ProductGridSkeleton count={8} />
      </div>
    </div>
  );
}
