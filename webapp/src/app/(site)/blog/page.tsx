import { Suspense } from "react";
import { BlogArchive } from "@/components/blog/archive";
import { BlogPostList } from "@/components/blog/post-list";
import { InkArtwork } from "@/components/home/editorial-motion";
import { PageOpenGraph } from "@/components/page-open-graph";
import { siteConfig } from "@/config/site";
import { getBlogPosts } from "@/lib/blog";
import { pageMetadata } from "@/lib/site";

const title = "Blog";
const description = "Pasquale Favella Blog";
export const metadata = pageMetadata(title, description);

export default async function BlogPage() {
  const posts = await getBlogPosts();
  const archivePosts = posts.map(({ number, title, body, description, createdAt, tags }) => ({
    number, title, body, description, createdAt, tags,
  }));
  const firstPage = archivePosts.slice(0, siteConfig.blog.archivePageSize);

  return (
    <main id="main-content" className="mx-auto max-w-5xl pt-12 pb-18 sm:pt-20">
      <PageOpenGraph title={title} description={description} />
      <header className="ink-archive-header relative isolate mb-8 grid items-end gap-4 sm:mb-12 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,39%)] sm:gap-10">
        <div>
          <h1 className="font-editorial text-[clamp(4.5rem,13.5vw,10rem)] leading-[0.83] tracking-[-0.08em]">Writing</h1>
          <p className="mt-6 max-w-[31ch] font-editorial text-2xl leading-tight tracking-[-0.025em] sm:mt-9 sm:text-3xl">
            Articles on software engineering, from <em className="text-primary">interfaces</em> to distributed systems.
          </p>
        </div>
        <InkArtwork artwork="archive" className="ink-archive-art relative block aspect-[2.9] w-full sm:aspect-[1.62]" />
      </header>
      <Suspense fallback={firstPage.length > 0 ? <BlogPostList posts={firstPage} /> : <p>No articles published yet.</p>}>
        <BlogArchive posts={archivePosts} />
      </Suspense>
    </main>
  );
}
