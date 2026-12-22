"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, Menu, Search, ShoppingBag } from "lucide-react";
import {
  useCartActions,
  useCartState,
  useWishlist,
} from "@/components/cart/CartProvider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export function SiteHeader({ shopName = "Store" }) {
  const pathname = usePathname();
  const router = useRouter();
  const { openCart } = useCartActions();
  const { totalQuantity } = useCartState();
  const { wishlistCount } = useWishlist();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  const navLinks = [
    { href: "/", label: "Home" },
  ];

  function handleSearchSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const trimmed = String(formData.get("q") || "").trim();
    setSearchOpen(false);
    setMobileOpen(false);
    if (trimmed) {
      router.push(`/?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/");
    }
  }

  return (
    <header className="storefront-surface-header sticky top-0 z-40 w-full border-b border-border/80 backdrop-blur-xl">
      <div className="storefront-container flex h-16 items-center justify-between gap-4 lg:grid lg:grid-cols-3">
        {/* Left: Mobile menu + Brand */}
        <div className="flex items-center gap-3">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-sm"
                  className="bg-background/80 hover:bg-background lg:hidden"
                  aria-label="Open navigation menu"
                />
              }
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" className="w-80 p-0">
              <SheetHeader className="border-b px-6 py-4 text-left">
                <SheetTitle className="text-base font-semibold tracking-tight">
                  {shopName}
                </SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-6 p-6">
                <form onSubmit={handleSearchSubmit} className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    name="q"
                    aria-label="Search products"
                    placeholder="Search products..."
                    className="border-border bg-background pr-3 pl-9"
                  />
                </form>

                <nav className="flex flex-col gap-1">
                  {navLinks.map((item) => {
                    const isActive =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname?.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          buttonVariants({
                            variant: isActive ? "default" : "ghost",
                            className: "w-full justify-start",
                          })
                        )}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                  <Link
                    href="/wishlist"
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      buttonVariants({
                        variant: pathname?.startsWith("/wishlist")
                          ? "default"
                          : "ghost",
                        className: "w-full justify-between",
                      })
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Heart className="size-4" />
                      Wishlist
                    </span>
                    {wishlistCount > 0 && (
                      <Badge variant="secondary" className="tabular-nums">
                        {wishlistCount}
                      </Badge>
                    )}
                  </Link>
                </nav>

                <Separator />

                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-between"
                  onClick={() => {
                    setMobileOpen(false);
                    openCart();
                  }}
                >
                  <span className="flex items-center gap-2">
                    <ShoppingBag className="size-4" />
                    Shopping Bag
                  </span>
                  <Badge variant="secondary" className="tabular-nums">
                    {totalQuantity}
                  </Badge>
                </Button>
              </div>
            </SheetContent>
          </Sheet>

          <Link
            href="/"
            className="font-heading flex items-center gap-2.5 text-base font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80"
          >
            <span className="flex size-7 items-center justify-center rounded-(--storefront-radius-badge) bg-primary text-xs font-bold text-primary-foreground shadow-xs">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className="size-4"
                aria-hidden="true"
              >
                <path d="M12 3L4 9l8 6 8-6-8-6z" />
                <path d="M4 15l8 6 8-6" />
              </svg>
            </span>
            <span>{shopName}</span>
          </Link>
        </div>

        {/* Center: Desktop Nav */}
        <nav
          aria-label="Primary"
          className="hidden items-center justify-center gap-1.5 lg:flex"
        >
          {navLinks.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={buttonVariants({
                  variant: isActive ? "default" : "ghost",
                  size: "sm",
                  className: isActive
                    ? "px-3.5"
                    : "px-3.5 hover:bg-background/70",
                })}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Search Dialog + Theme Toggle + Wishlist + Cart Trigger */}
        <div className="flex items-center justify-end gap-2">
          <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
            <DialogTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 bg-background/80 px-2.5 hover:bg-background sm:px-3"
                  aria-label="Search catalog"
                />
              }
            >
              <Search className="size-4" />
              <span className="hidden text-muted-foreground xl:inline">
                Search
              </span>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Search Store</DialogTitle>
                <DialogDescription>
                  Find products by title, category, or keyword.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSearchSubmit} className="flex gap-2">
                <Input
                  ref={searchInputRef}
                  type="search"
                  name="q"
                  aria-label="Search products"
                  placeholder="Search products..."
                  className="border-border bg-background px-3"
                />
                <Button type="submit">Search</Button>
              </form>
            </DialogContent>
          </Dialog>

          <ThemeToggle />

          <Link
            href="/wishlist"
            aria-label={`Wishlist (${wishlistCount} saved items)`}
            className={buttonVariants({
              variant: pathname?.startsWith("/wishlist") ? "default" : "outline",
              size: "sm",
              className: cn(
                "relative gap-1.5 px-2.5",
                !pathname?.startsWith("/wishlist") &&
                  "bg-background/80 hover:bg-background"
              ),
            })}
          >
            <Heart className="size-4" />
            {wishlistCount > 0 && (
              <Badge
                variant={pathname?.startsWith("/wishlist") ? "secondary" : "default"}
                className="h-5 min-w-5 px-1.5 tabular-nums"
              >
                {wishlistCount}
              </Badge>
            )}
          </Link>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openCart}
            className="gap-2 bg-background/80 px-3 hover:bg-background"
            aria-label={`Open shopping bag (${totalQuantity} items)`}
          >
            <ShoppingBag className="size-4" />
            <span className="hidden sm:inline">Bag</span>
            <Badge
              variant={totalQuantity > 0 ? "default" : "secondary"}
              className="h-5 min-w-5 px-1.5 tabular-nums"
            >
              {totalQuantity}
            </Badge>
          </Button>
        </div>
      </div>
    </header>
  );
}
