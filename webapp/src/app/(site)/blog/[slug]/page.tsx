import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleContent } from "@/components/blog/article-content";
import { BlogComments } from "@/components/blog/comments";
import { PageOpenGraph } from "@/components/page-open-graph";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBlogPosts } from "@/lib/blog";
import { pageMetadata } from "@/lib/site";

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
  return pageMetadata(post.title, post.metaDescription);
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const post = await getPost(params);

  return (
    <main id="main-content" className="mx-auto max-w-3xl py-12 sm:py-16">
      <PageOpenGraph title={post.title} description={post.metaDescription} tags={post.tags} />
      <Button asChild variant="link" className="min-h-11 px-0 text-link hover:text-primary"><Link href="/blog"><ArrowLeft aria-hidden="true" /> All articles</Link></Button>
      <article className="mt-8">
        <header className="pb-5 sm:pb-8">
          <time dateTime={post.createdAt} className="text-[0.69rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">{dateFormat.format(new Date(post.createdAt))}</time>
          <h1 className="mt-4 font-editorial text-[clamp(2.5rem,5.5vw,4.15rem)] leading-[1.02] tracking-[-0.055em] wrap-break-word">{post.title}</h1>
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
      <BlogComments key={post.number} title={post.title} />
    </main>
  );
}
