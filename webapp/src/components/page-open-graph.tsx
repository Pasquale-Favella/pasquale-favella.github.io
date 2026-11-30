import { siteConfig } from "@/config/site";
import { siteUrl } from "@/lib/site";

type PageOpenGraphProps = {
  title: string;
  description: string;
  tags?: string[];
};

// React hoists these tags to <head>. Next.js derives Twitter tags from its openGraph metadata.
export function PageOpenGraph({ title, description, tags }: PageOpenGraphProps) {
  return (
    <>
      <meta property="og:title" content={`${siteConfig.author.name} | ${title}`} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:url" content={siteUrl.href} />
      <meta property="og:type" content={tags ? "article" : "website"} />
      <meta property="og:image" content={new URL("/og-image.png", siteUrl).href} />
      <meta property="og:locale" content={siteConfig.locale} />
      <meta property="og:site_name" content={`${siteConfig.author.name} blogfolio`} />
      {tags?.map((tag) => <meta key={tag} property="article:tag" content={tag} />)}
    </>
  );
}
