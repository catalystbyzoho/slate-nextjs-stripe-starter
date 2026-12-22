import Link from "next/link";
import { notFound } from "next/navigation";
import {
  DEFAULT_PRODUCTS,
  getProductByHandleFromList,
  getRecommendationsForProduct,
} from "@/lib/catalog";
import { stripHtml } from "@/lib/format";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { ProductDetailsClient } from "@/components/product/ProductDetailsClient";
import { ProductCard } from "@/components/product/ProductCard";

export function generateStaticParams() {
  return DEFAULT_PRODUCTS.map((product) => ({
    handle: product.handle,
  }));
}

export async function generateMetadata({ params }) {
  const { handle } = await params;
  const product = getProductByHandleFromList(handle, DEFAULT_PRODUCTS);

  if (!product) {
    return { title: "Product Not Found" };
  }

  return {
    title: product.seo?.title || product.title,
    description:
      product.seo?.description ||
      stripHtml(product.description).slice(0, 160) ||
      product.title,
  };
}

export default async function ProductDetailPage({ params }) {
  const { handle } = await params;
  const product = getProductByHandleFromList(handle, DEFAULT_PRODUCTS);

  if (!product) {
    notFound();
  }

  const relatedProducts = getRecommendationsForProduct(
    product,
    DEFAULT_PRODUCTS,
    4
  );

  return (
    <div className="storefront-container py-8 lg:py-12">
      <Breadcrumb className="mb-8">
        <BreadcrumbList className="text-xs sm:text-sm">
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/" />}>Home</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="truncate font-medium">
              {product.title}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <ProductDetailsClient key={product.id} product={product} />

      {relatedProducts.length > 0 && (
        <section className="mt-16 border-t border-border pt-14 lg:mt-24">
          <div className="mb-8 space-y-1">
            <p className="storefront-kicker">Recommended</p>
            <h2 className="storefront-heading text-2xl font-semibold">
              You May Also Like
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-4">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
