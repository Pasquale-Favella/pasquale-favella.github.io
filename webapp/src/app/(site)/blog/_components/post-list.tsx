import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { BlogPost } from "@/lib/blog";

export type BlogPostSummary = Pick<BlogPost, "number" | "title" | "description" | "createdAt" | "tags">;

const dateFormatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function BlogPostList({ posts, headingLevel = 2 }: { posts: readonly BlogPostSummary[]; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <ul className="grid" aria-label="Articles">
      {posts.map((post) => (
        <li key={post.number} className="relative border-t border-border/80 py-5 before:absolute before:-top-[2px] before:left-0 before:size-[4px] before:rounded-full before:bg-(--circuit) sm:py-6">
          <article className="grid gap-2 sm:gap-3">
            <time dateTime={post.createdAt} className="text-[0.69rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              {dateFormatter.format(new Date(post.createdAt))}
            </time>
            <div className="min-w-0 space-y-2.5">
              <Heading className="font-editorial text-[clamp(1.65rem,3.1vw,2.65rem)] leading-[1.04] tracking-[-0.045em]">
                <Link
                  href={`/blog/${post.number}`}
                  className="group/article flex items-start justify-between gap-3 rounded-sm wrap-anywhere hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  <span>{post.title}</span>
                  <ArrowUpRight aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary motion-safe:transition-transform motion-safe:group-hover/article:translate-x-0.5 motion-safe:group-hover/article:-translate-y-0.5" />
                </Link>
              </Heading>
              {post.description && (
                <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {post.description}
                </p>
              )}
              {post.tags.length > 0 && (
                <ul aria-label="Tags" className="flex flex-wrap gap-2">
                  {post.tags.map((tag) => (
                    <li key={tag}>
                      <Badge asChild variant="outline" className="h-auto min-h-7 border-link/20 bg-background/60 text-xs text-link hover:border-primary/50 hover:text-primary">
                        <Link href={{ pathname: "/blog", query: { tag } }}>{tag}</Link>
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}
