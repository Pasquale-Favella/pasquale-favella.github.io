import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { BlogPostList, type BlogPostSummary } from "@/app/(site)/blog/_components/post-list";
import { InkArtwork } from "@/components/ink/editorial-motion";
import { Button } from "@/components/ui/button";
import type { RepositoryProject } from "@/lib/projects";
import { cn } from "@/lib/utils";

type LandingSectionsProps = {
  featured: RepositoryProject;
  work: RepositoryProject[];
  posts: BlogPostSummary[];
};

const section = "ink-section mx-auto max-w-360";
const heading = "font-editorial text-[clamp(3.4rem,8vw,8.4rem)] leading-[0.87] tracking-[-0.075em]";

const eyebrow = "flex items-center gap-3 font-sans text-xs font-semibold tracking-[0.22em] uppercase text-muted-foreground";
const number = (index: number) => String(index + 1).padStart(2, "0");
const index = "font-sans text-xs font-semibold tracking-[0.16em] tabular-nums";

/**
 * Selected work reads as one index: the featured project opens it at full size, the others follow
 * a step down, numbered like the boards of the stack drawn beside them.
 */
function WorkIndex({ featured, work }: { featured: RepositoryProject; work: RepositoryProject[] }) {
  return (
    <ol className="grid gap-10 sm:gap-12">
      <li className="ink-reveal grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3">
        <span className={cn(index, "pt-2 text-primary")}>{number(0)}</span>
        <article>
          <p className={eyebrow}>Featured project</p>
          <h3 className="mt-3 font-editorial text-[clamp(2.8rem,4.6vw,4.9rem)] leading-[0.93] tracking-[-0.065em] wrap-anywhere">{featured.title}</h3>
          {featured.description && <p className="mt-4 max-w-[42ch] text-base leading-relaxed sm:mt-5 sm:text-lg">{featured.description}</p>}
          {featured.topics.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-[0.68rem] font-semibold tracking-[0.17em] text-muted-foreground uppercase" aria-label="Featured project topics">
              {featured.topics.map((topic) => <li key={topic}>{topic}</li>)}
            </ul>
          )}
          <Button asChild variant="link" className="group mt-4 min-h-11 justify-start gap-2 px-0 text-base text-link hover:text-primary">
            <a href={featured.url}>Explore {featured.title} <ArrowUpRight aria-hidden="true" className="text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" /></a>
          </Button>
        </article>
      </li>
      {work.map((project, position) => (
        <li key={project.url} className="ink-reveal">
          <a href={project.url} className="group grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
            <span className={cn(index, "text-muted-foreground transition-colors group-hover:text-primary")}>{number(position + 1)}</span>
            <span className="min-w-0">
              <span className="block font-editorial text-3xl/none tracking-tight wrap-anywhere transition-colors group-hover:text-primary sm:text-[2.35rem]/none">{project.title}</span>
              {project.description && <span className="mt-2 block max-w-[46ch] text-sm leading-relaxed text-muted-foreground sm:text-base">{project.description}</span>}
            </span>
            <ArrowUpRight aria-hidden="true" className="size-5 self-start text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-1 motion-safe:group-hover:-translate-y-1" />
          </a>
        </li>
      ))}
    </ol>
  );
}

export function LandingSections({ featured, work, posts }: LandingSectionsProps) {
  return (
    <>
      <section id="work" className={section} aria-labelledby="work-heading">
        <div className="flex items-start justify-between gap-6">
          <h2 id="work-heading" className={cn(heading, "ink-reveal")}>Selected <em className="text-primary">work</em></h2>
          <span aria-hidden="true" lang="ja" className="ink-hanko">作品</span>
        </div>
        <div className="mt-8 grid items-start gap-8 sm:mt-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-[clamp(2.5rem,6vw,6.5rem)]">
          {/* The stack stays in view while the index scrolls past it. */}
          <div className="lg:sticky lg:top-[calc(var(--site-header-height)+2rem)]">
            <InkArtwork artwork="strata" className="ink-plate relative aspect-[1.45] w-full lg:aspect-[1.2]" />
          </div>
          <div className="lg:pt-[clamp(1rem,4vw,3.5rem)]">
            <WorkIndex featured={featured} work={work} />
          </div>
        </div>
      </section>

      <section id="writing" className={section} aria-labelledby="writing-heading">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-[clamp(2rem,6vw,6.25rem)]">
          <div>
            <div className="flex items-start justify-between gap-6">
              <h2 id="writing-heading" className={cn(heading, "ink-reveal")}>Writing</h2>
              <span aria-hidden="true" lang="ja" className="ink-hanko">執筆</span>
            </div>
            <Button asChild variant="link" className="mt-4 h-11 gap-3 px-0 text-base text-link hover:text-primary">
              <Link href="/blog">Article archive <ArrowRight aria-hidden="true" /></Link>
            </Button>
            <InkArtwork artwork="marbling" className="ink-plate relative mt-6 aspect-[2.3] w-full sm:aspect-[2.6] lg:aspect-[1.8]" />
          </div>
          {posts.length > 0 ? <BlogPostList posts={posts} headingLevel={3} /> : <p>No articles published yet.</p>}
        </div>
      </section>
    </>
  );
}
