import type { Metadata } from "next";
import { Suspense } from "react";
import { BlogArchive } from "@/components/blog/archive";
import { BlogPostList } from "@/components/blog/post-list";
import { siteConfig } from "@/config/site";
import { getBlogPosts } from "@/lib/blog";
import { siteOpenGraph } from "@/lib/site";

export const metadata: Metadata = {
  title: "Blog",
  description: `Articles by ${siteConfig.author.name} on software engineering.`,
  alternates: { canonical: "/blog" },
  openGraph: { ...siteOpenGraph, type: "website", url: "/blog", title: "Writing" },
};

export default async function BlogPage() {
  const posts = await getBlogPosts();
  const archivePosts = posts.map(({ number, title, body, description, createdAt, tags }) => ({
    number, title, body, description, createdAt, tags,
  }));
  const firstPage = archivePosts.slice(0, siteConfig.blog.archivePageSize);

  return (
    <main id="main-content" className="mx-auto max-w-3xl py-12 sm:py-16">
      <header className="mb-10">
        <h1 className="font-heading text-6xl leading-none tracking-tight sm:text-8xl">Writing</h1>
        <p className="mt-4 text-muted-foreground">Articles on software engineering, from interfaces to distributed systems.</p>
      </header>
      <Suspense fallback={firstPage.length > 0 ? <BlogPostList posts={firstPage} /> : <p>No articles published yet.</p>}>
        <BlogArchive posts={archivePosts} />
      </Suspense>
    </main>
  );
}
