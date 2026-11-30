import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleContent } from "@/components/blog/article-content";
import { Badge } from "@/components/ui/badge";
import { siteConfig } from "@/config/site";
import { getBlogPosts } from "@/lib/blog";
import { siteOpenGraph, siteUrl } from "@/lib/site";

type ArticlePageProps = PageProps<"/blog/[slug]">;

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
});

export const dynamicParams = false;

export async function generateStaticParams() {
  const posts = await getBlogPosts();
  return posts.map(({ number }) => ({ slug: String(number) }));
}

async function getPost(params: ArticlePageProps["params"]) {
  const { slug } = await params;
  const posts = await getBlogPosts();
  const post = posts.find(({ number }) => String(number) === slug);
  if (!post) notFound();
  return post;
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const post = await getPost(params);
  const path = `/blog/${post.number}`;
  return {
    title: post.title,
    description: post.description || undefined,
    alternates: { canonical: path },
    openGraph: {
      ...siteOpenGraph,
      type: "article",
      url: path,
      title: post.title,
      description: post.description || undefined,
      publishedTime: post.createdAt,
      modifiedTime: post.updatedAt,
      tags: post.tags,
    },
  };
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const post = await getPost(params);
  const articleData = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    mainEntityOfPage: new URL(`/blog/${post.number}`, siteUrl).href,
    headline: post.title,
    description: post.description || undefined,
    datePublished: post.createdAt,
    dateModified: post.updatedAt,
    image: new URL(siteOpenGraph.images[0].url, siteUrl).href,
    author: { "@type": "Person", name: siteConfig.author.name, url: siteUrl.href },
  };

  return (
    <main id="main-content" className="mx-auto max-w-3xl py-12 sm:py-16">
      <Link href="/blog" className="text-sm font-medium text-link underline underline-offset-4 hover:text-primary">All articles</Link>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleData).replace(/</g, "\\u003c") }} />
      <article className="mt-8">
        <header className="border-b border-border pb-8">
          <time dateTime={post.createdAt} className="text-sm text-muted-foreground">{dateFormat.format(new Date(post.createdAt))}</time>
          <h1 className="mt-3 font-heading text-5xl leading-[0.98] tracking-tight wrap-break-word sm:text-7xl">{post.title}</h1>
          {post.tags.length > 0 && (
            <ul aria-label="Article tags" className="mt-5 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <li key={tag}>
                  <Badge asChild variant="outline" className="h-auto min-h-8 text-sm text-link">
                    <Link href={{ pathname: "/blog", query: { tag } }}>{tag}</Link>
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </header>
        <ArticleContent markdown={post.body} />
      </article>
      <a href={post.url} className="mt-10 inline-block text-sm font-medium text-link underline underline-offset-4 hover:text-primary">View article on GitHub</a>
    </main>
  );
}
