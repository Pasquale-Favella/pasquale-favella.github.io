import { siteConfig } from "@/config/site";
import { env } from "@/env";

export const siteUrl = new URL(env.NEXT_PUBLIC_SITE_URL);

export const siteOpenGraph = {
  siteName: siteConfig.author.name,
  locale: siteConfig.locale,
  images: [{
    url: "/opengraph-image.png",
    ...siteConfig.socialImage,
    alt: `${siteConfig.author.name}, ${siteConfig.author.role}`,
  }],
};
