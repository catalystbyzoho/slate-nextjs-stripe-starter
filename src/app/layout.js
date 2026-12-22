import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SHOP_INFO } from "@/lib/catalog";
import { CartProvider } from "@/components/cart/CartProvider";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { THEME_STORAGE_KEY } from "@/lib/storage";

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});var d=t!=="light";var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: {
    default: SHOP_INFO.name,
    template: `%s | ${SHOP_INFO.name}`,
  },
  description: SHOP_INFO.description,
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="storefront-canvas flex min-h-full flex-col">
        <CartProvider>
          <SiteHeader shopName={SHOP_INFO.name} />
          <main className="flex-1">{children}</main>
          <SiteFooter
            shopName={SHOP_INFO.name}
            shopDescription={SHOP_INFO.description}
          />
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
