import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { BlogPostList, type BlogPostSummary } from "@/components/blog/post-list";
import { InkArtwork } from "@/components/home/editorial-motion";
import { ProjectStage } from "@/components/home/project-stage";
import { Badge } from "@/components/ui/badge";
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

function ProjectLinks({ projects }: { projects: RepositoryProject[] }) {
  return (
    <ul className="grid gap-x-16 gap-y-8 md:grid-cols-2">
      {projects.map((project) => (
        <li key={project.url} className="ink-reveal">
          <h3>
            <Button asChild variant="link" className="group h-auto min-h-11 justify-start gap-4 px-0 text-left font-editorial text-4xl/none tracking-tight whitespace-normal text-foreground hover:text-primary hover:no-underline sm:text-5xl/none">
              <a href={project.url}>
                <span className="wrap-anywhere">{project.title}</span>
                <ArrowUpRight aria-hidden="true" className="size-5 text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-1 motion-safe:group-hover:-translate-y-1" />
              </a>
            </Button>
          </h3>
          {project.description && <p className="mt-2 max-w-[48ch] text-sm leading-relaxed text-muted-foreground sm:text-base">{project.description}</p>}
        </li>
      ))}
    </ul>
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
        <div className="mt-7 sm:mt-10">
          <ProjectStage>
            <h3 className="font-editorial text-[clamp(2.8rem,5vw,5.5rem)] leading-[0.93] tracking-[-0.065em] wrap-anywhere">{featured.title}</h3>
            {featured.description && <p className="mt-4 max-w-[40ch] text-base leading-relaxed text-muted-foreground sm:mt-5 sm:text-lg">{featured.description}</p>}
            {featured.topics.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-2" aria-label="Featured project topics">
                {featured.topics.map((topic) => <li key={topic}><Badge variant="outline" className="min-h-7 border-link/30 text-xs text-link">{topic}</Badge></li>)}
              </ul>
            )}
            <Button asChild variant="link" className="group mt-4 min-h-11 justify-start gap-2 px-0 text-base text-link hover:text-primary">
              <a href={featured.url}>Explore {featured.title} <ArrowUpRight aria-hidden="true" className="text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" /></a>
            </Button>
          </ProjectStage>
        </div>
        {work.length > 0 && <div className="mt-9 sm:mt-12"><ProjectLinks projects={work} /></div>}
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
            <InkArtwork artwork="ranges" className="ink-plate relative mt-6 aspect-[2.3] w-full sm:aspect-[2.6] lg:aspect-[1.8]" />
          </div>
          {posts.length > 0 ? <BlogPostList posts={posts} headingLevel={3} /> : <p>No articles published yet.</p>}
        </div>
      </section>
    </>
  );
}
