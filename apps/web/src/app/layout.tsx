import type { Metadata, Viewport } from "next";
import { Figtree, Fraunces } from "next/font/google";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { THEME_SCRIPT } from "@/components/ThemeSwitch";
import { site } from "@/lib/site";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "Journey Atlas, turn any journey into a scroll story on a 3D globe",
    template: "%s · Journey Atlas",
  },
  description: site.description,
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    apple: { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
  },
  alternates: { canonical: "./" },
  openGraph: {
    type: "website",
    siteName: "Journey Atlas",
    title: "Journey Atlas",
    description: site.description,
    images: ["/img/og.png"],
  },
  twitter: { card: "summary_large_image", images: ["/img/og.png"] },
};

export const viewport: Viewport = { themeColor: "#efe5cf" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="paper"
      className={`${figtree.variable} ${fraunces.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script>{THEME_SCRIPT}</script>
      </head>
      <body className="min-h-[100dvh] bg-bg text-fg">
        {children}
        <GoogleAnalytics />
      </body>
    </html>
  );
}
