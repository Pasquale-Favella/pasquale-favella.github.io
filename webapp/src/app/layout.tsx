import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { StoreProvider } from "@/components/store-provider";
import { AppTheme } from "@/components/theme";
import { TooltipProvider } from "@/components/ui/tooltip";
import { siteConfig } from "@/config/site";
import { env } from "@/env";
import { siteUrl } from "@/lib/site";
import "./globals.css";

// Self-hosted through next/font so the faces are preloaded and their fallbacks are metric-matched:
// the page lays out once with the right fonts instead of reflowing when they arrive.
const bodoni = localFont({
  src: [
    { path: "../../node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-wght-normal.woff2", weight: "400 900", style: "normal" },
    { path: "../../node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-wght-italic.woff2", weight: "400 900", style: "italic" },
  ],
  variable: "--font-bodoni",
  display: "swap",
  fallback: ["Times New Roman", "serif"],
});

const inter = localFont({
  src: [{ path: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-inter",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: siteConfig.author.name, template: `${siteConfig.author.name} | %s` },
  description: siteConfig.description,
  icons: { icon: new URL("/favicon.ico", siteUrl) },
  verification: { google: env.NEXT_PUBLIC_GOOGLE_VERIFICATION_CONTENT },
};

export const viewport: Viewport = { width: "device-width", initialScale: undefined, interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={siteConfig.language} className={`${bodoni.variable} ${inter.variable}`} suppressHydrationWarning>
      <body>
        <StoreProvider>
          <AppTheme>
            <TooltipProvider delayDuration={300}>
              <NuqsAdapter>{children}</NuqsAdapter>
            </TooltipProvider>
          </AppTheme>
        </StoreProvider>
      </body>
    </html>
  );
}
