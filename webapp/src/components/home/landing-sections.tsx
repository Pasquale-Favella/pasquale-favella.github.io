import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { BlogPostList, type BlogPostSummary } from "@/components/blog/post-list";
import { EditorialArtwork } from "@/components/home/editorial-motion";
import { WatchtowerPreview } from "@/components/home/watchtower-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { siteConfig } from "@/config/site";
import type { RepositoryProject } from "@/lib/projects";

type LandingSectionsProps = {
  featured: RepositoryProject;
  work: RepositoryProject[];
  lab: RepositoryProject[];
  posts: BlogPostSummary[];
};

const section = "scroll-mt-8 border-t border-foreground/25 py-14 sm:py-20 lg:py-24";
const heading = "font-editorial text-5xl leading-none tracking-[-0.065em] sm:text-6xl lg:text-7xl";
const projectLink = "h-auto min-h-11 justify-start px-0 text-link hover:text-primary";

function ProjectCard({ project, artwork }: { project: RepositoryProject; artwork: "landscape" | "writing" }) {
  return (
    <Card className="overflow-hidden rounded-xl border-foreground/20 bg-background pt-0 shadow-none">
      <EditorialArtwork artwork={artwork} className="aspect-4/1 max-h-44 w-full" />
      <CardHeader className="gap-2">
        <CardTitle><h3 className="font-editorial text-3xl leading-tight tracking-tight">{project.title}</h3></CardTitle>
        {project.description && <CardDescription className="text-base leading-relaxed">{project.description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <Button asChild variant="link" className={projectLink}>
          <a href={project.url}>View repository <ArrowUpRight aria-hidden="true" /></a>
        </Button>
      </CardContent>
    </Card>
  );
}

export function LandingSections({ featured, work, lab, posts }: LandingSectionsProps) {
  const { author, contact, github } = siteConfig;
  return (
    <div className="mx-auto max-w-360">
      <section id="work" className={section} aria-labelledby="work-heading">
        <h2 id="work-heading" className={heading}>Selected work</h2>
        <div className="mt-9 grid items-center gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16">
          <div>
            <h3 className="font-editorial text-4xl leading-none tracking-[-0.055em] sm:text-5xl">{featured.title}</h3>
            {featured.description && <p className="mt-5 max-w-prose text-base leading-relaxed text-muted-foreground sm:text-lg">{featured.description}</p>}
            {featured.topics.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-2" aria-label="Featured project topics">
                {featured.topics.map((topic) => <li key={topic}><Badge variant="outline">{topic}</Badge></li>)}
              </ul>
            )}
            <Button asChild variant="outline" className="mt-6 min-h-11 border-foreground/35 px-4">
              <a href={featured.url}>View on GitHub <ArrowUpRight aria-hidden="true" /></a>
            </Button>
          </div>
          {siteConfig.featuredProject.repo === "watchtower" ? (
            <WatchtowerPreview title={featured.title} />
          ) : <EditorialArtwork artwork="landscape" className="aspect-2/1 w-full rounded-xl" />}
        </div>
        {work.length > 0 && (
          <div className="mt-9 grid gap-5 sm:grid-cols-2">
            {work.map((project) => <ProjectCard key={project.url} project={project} artwork="landscape" />)}
          </div>
        )}
      </section>

      <section id="writing" className={section} aria-labelledby="writing-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="writing-heading" className={heading}>Writing</h2>
          <Button asChild variant="outline" className="min-h-11 border-foreground/35 px-4"><Link href="/blog">Article archive</Link></Button>
        </div>
        <div className="mt-9 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,24%)] lg:gap-16">
          {posts.length > 0 ? <BlogPostList posts={posts} /> : <p>No articles published yet.</p>}
          <EditorialArtwork artwork="writing" className="hidden aspect-square w-full rounded-xl lg:block" />
        </div>
      </section>

      <section id="lab" className={section} aria-labelledby="lab-heading">
        <h2 id="lab-heading" className={heading}>Lab</h2>
        <div className="mt-9 grid gap-5 sm:grid-cols-2">
          {lab.map((project, index) => <ProjectCard key={project.url} project={project} artwork={index % 2 === 0 ? "writing" : "landscape"} />)}
        </div>
      </section>

      <section id="about" className={section} aria-labelledby="about-heading">
        <div className="grid items-start gap-6 lg:grid-cols-[0.65fr_1fr] lg:gap-12">
          <h2 id="about-heading" className={heading}>About</h2>
          <div>
            <p className="max-w-[28ch] font-editorial text-3xl leading-tight tracking-tight sm:text-4xl">
              I’m {author.name}, a software engineer building products, systems and interfaces.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild variant="outline" className="min-h-11 border-foreground/35 px-4"><a href={`https://github.com/${github.owner}`}>GitHub <ArrowUpRight aria-hidden="true" /></a></Button>
              <Button asChild variant="outline" className="min-h-11 border-foreground/35 px-4"><a href={contact.linkedin}>LinkedIn <ArrowUpRight aria-hidden="true" /></a></Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
