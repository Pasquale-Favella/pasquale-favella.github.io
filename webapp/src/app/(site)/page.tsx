import type { Metadata } from "next";
import Link from "next/link";
import { EditorialField } from "@/components/editorial-field";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { getBlogPosts } from "@/lib/blog";
import { siteOpenGraph } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { ...siteOpenGraph, type: "website", url: "/", title: siteConfig.author.name },
};

export default async function Home() {
  const latestPosts = (await getBlogPosts()).slice(0, siteConfig.blog.latestPostCount);

  return (
    <main id="main-content" className="relative isolate grid items-center gap-y-8 py-10 sm:py-16 lg:min-h-[calc(100svh-8rem)] lg:grid-cols-12 lg:gap-x-6 lg:py-20">
      <div className="relative z-10 lg:col-span-5 lg:col-start-1 lg:row-start-1">
        <p className="mb-5 font-medium text-primary">{siteConfig.author.role}</p>
        <h1 className="font-heading text-[clamp(4.25rem,10vw,9.5rem)] leading-[0.82] tracking-[-0.04em]">
          {siteConfig.author.firstName}<br />{siteConfig.author.lastName}
        </h1>
        <p className="mt-8 max-w-md font-heading text-4xl leading-[1.05] sm:text-5xl">
          {siteConfig.headline.text} <em className="text-primary">{siteConfig.headline.emphasis}</em>.
        </p>
      </div>

      <div aria-hidden="true" className="h-60 bg-[radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--accent)_32%,transparent),transparent_72%)] sm:h-80 lg:absolute lg:inset-y-4 lg:right-[22%] lg:left-[23%] lg:h-auto">
        <EditorialField />
      </div>

      <section aria-labelledby="latest-writing" className="relative z-10 border-t border-border pt-5 lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:bg-background/85 lg:pl-5">
        <h2 id="latest-writing" className="flex items-center gap-2 text-base font-medium text-link">
          <span aria-hidden="true" className="size-2 rounded-full bg-vermilion" />
          Latest writing
        </h2>
        {latestPosts.length > 0 ? (
          <ul className="mt-3 divide-y divide-border">
            {latestPosts.map((post) => (
              <li key={post.number} className="py-4">
                <Link href={`/blog/${post.number}`} className="inline-block font-heading text-3xl leading-tight underline-offset-4 hover:text-primary hover:underline">
                  {post.title}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="my-5 text-muted-foreground">The archive is empty.</p>
        )}
        <Button asChild size="lg" className="mt-3 min-h-11 px-4">
          <Link href="/blog">Browse the archive</Link>
        </Button>
      </section>
    </main>
  );
}
