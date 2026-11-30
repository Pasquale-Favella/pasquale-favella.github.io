import type { Metadata } from "next";
import "@fontsource-variable/inter/wght.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { AppTheme } from "@/components/theme";
import { siteConfig } from "@/config/site";
import { env } from "@/env";
import { siteUrl } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: siteConfig.author.name, template: `${siteConfig.author.name} | %s` },
  description: siteConfig.description,
  verification: { google: env.NEXT_PUBLIC_GOOGLE_VERIFICATION_CONTENT },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={siteConfig.language} suppressHydrationWarning>
      <body>
        <AppTheme>
          <NuqsAdapter>{children}</NuqsAdapter>
        </AppTheme>
      </body>
    </html>
  );
}
