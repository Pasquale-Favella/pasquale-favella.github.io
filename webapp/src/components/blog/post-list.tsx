import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { BlogPost } from "@/lib/blog";

export type BlogPostSummary = Pick<BlogPost, "number" | "title" | "description" | "createdAt" | "tags">;

const dateFormatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function BlogPostList({ posts }: { posts: readonly BlogPostSummary[] }) {
  return (
    <ul className="divide-y border-y" aria-label="Articles">
      {posts.map((post) => (
        <li key={post.number}>
          <article className="grid gap-2 py-6 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-5 sm:py-8">
            <time dateTime={post.createdAt} className="text-sm text-muted-foreground sm:mt-1.5">
              {dateFormatter.format(new Date(post.createdAt))}
            </time>
            <div className="min-w-0 space-y-2.5">
              <h2 className="font-heading text-2xl leading-tight tracking-tight sm:text-3xl">
                <Link
                  href={`/blog/${post.number}`}
                  className="rounded-sm wrap-anywhere underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  {post.title}
                </Link>
              </h2>
              {post.description && (
                <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {post.description}
                </p>
              )}
              {post.tags.length > 0 && (
                <ul aria-label="Tags" className="flex flex-wrap gap-2">
                  {post.tags.map((tag) => (
                    <li key={tag}>
                      <Badge variant="outline" className="h-auto min-h-6 text-muted-foreground">{tag}</Badge>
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
