import type { MetadataRoute } from "next";
import { getBlogPosts } from "@/lib/blog";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getBlogPosts();
  return [
    { url: siteUrl.href },
    { url: new URL("/blog", siteUrl).href },
    ...posts.map((post) => ({
      url: new URL(`/blog/${post.number}`, siteUrl).href,
      lastModified: post.updatedAt,
    })),
  ];
}
