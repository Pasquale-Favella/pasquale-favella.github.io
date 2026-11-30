import "@fontsource-variable/bodoni-moda";
import "@fontsource-variable/bodoni-moda/wght-italic.css";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EditorialArtwork, EditorialMotion, EditorialMotionToggle } from "@/components/home/editorial-motion";
import { LandingSections } from "@/components/home/landing-sections";
import { SiteCommandMenu } from "@/components/site-command-menu";
import { ThemeToggle } from "@/components/theme";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { siteConfig } from "@/config/site";
import { getBlogPosts } from "@/lib/blog";
import { getLandingProjects } from "@/lib/projects";
import { siteOpenGraph } from "@/lib/site";
import { cn } from "@/lib/utils";

const grid = "gap-[clamp(0.8rem,1.5vw,1.75rem)] lg:grid lg:grid-cols-12";
const label = "flex items-center gap-3 font-sans text-[clamp(0.72rem,0.84vw,0.88rem)] font-semibold tracking-[0.22em] uppercase";
const labelRule = "after:block after:h-px after:w-[clamp(1.4rem,3.5vw,3.6rem)] after:bg-foreground/35 after:content-['']";
const labelDot = "before:block before:size-[0.45rem] before:shrink-0 before:rounded-full before:bg-vermilion before:content-['']";
const editorialLink = "h-auto min-h-11 gap-[clamp(0.5rem,1.2vw,1.25rem)] rounded-none border-0 p-0 font-editorial text-foreground hover:text-primary hover:no-underline motion-reduce:transition-none active:not-aria-[haspopup]:translate-y-0";
const navLink = cn(editorialLink, "relative text-[clamp(1.05rem,1.65vw,1.6rem)] font-semibold");

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { ...siteOpenGraph, type: "website", url: "/", title: siteConfig.author.name },
};

export default async function Home() {
  const [posts, projects] = await Promise.all([getBlogPosts(), getLandingProjects()]);
  const [latestPost] = posts;
  const { featured: featuredProject } = projects;
  const { author, headline, exploring, navigation } = siteConfig;

  return (
    <EditorialMotion>
      <div className="mx-auto min-h-svh max-w-[120rem] overflow-clip [--home-gutter:clamp(1.25rem,3.65vw,4.5rem)]">
        <a href="#main-content" className="sr-only bg-background p-3 focus:not-sr-only focus:absolute focus:top-2 focus:left-(--home-gutter) focus:z-30">Skip to content</a>
        <header className="relative z-10 flex min-h-[clamp(4.5rem,10vh,6.5rem)] items-center justify-between gap-3 px-(--home-gutter)">
          <Button asChild variant="link" className={cn(editorialLink, "text-[2.6rem]/none font-normal tracking-[-0.1em]", labelRule, "after:hidden sm:after:block")}>
            <Link href="/" aria-label={`${author.name}, home`}>{author.monogram}</Link>
          </Button>
          <div className="flex items-center gap-2 sm:gap-4">
            <nav className={cn("hidden items-center gap-[clamp(0.8rem,2.2vw,2.5rem)] md:flex", labelRule)} aria-label="Main navigation">
              {navigation.map(({ label, href }) => (
                <Button key={href} asChild variant="link" className={cn(navLink, href === "/#work" && labelDot, href === "/#work" && "before:absolute before:right-full before:mr-2 before:size-2")}>
                  <Link href={href}>{label}</Link>
                </Button>
              ))}
            </nav>
            <SiteCommandMenu />
            <ThemeToggle />
          </div>
        </header>

        <main id="main-content" className="px-(--home-gutter)">
          <div className="relative isolate grid grid-cols-1 lg:block">
            <EditorialArtwork
              artwork="field"
              className="pointer-events-none order-2 -z-10 -mt-2 -mb-4 aspect-[1402/1122] h-auto max-h-[31rem] w-full sm:-mt-5 lg:absolute lg:top-[max(-10vh,-6.5rem)] lg:left-[1%] lg:m-0 lg:aspect-auto lg:h-[min(100%,57rem)] lg:max-h-none lg:w-3/4"
            />

            <div className={cn("contents lg:min-h-[clamp(34rem,72vh,52rem)]", grid)}>
              <section aria-labelledby="author-name" className="order-1 pt-[clamp(1.8rem,6vh,4rem)] lg:col-span-5 lg:pt-[clamp(4.2rem,11.6vh,7.5rem)]">
                <h1 id="author-name" className="font-editorial text-[clamp(4.1rem,12.8vw,7.7rem)] leading-[0.82] font-medium tracking-[-0.081em] lg:text-[clamp(4.3rem,7.45vw,8.95rem)]">{author.firstName}<br />{author.lastName}</h1>
                <p className={cn(label, labelRule, "mt-[1.65rem] gap-4 text-primary after:w-9 after:bg-current lg:mt-[clamp(1.85rem,5.2vh,3.1rem)]")}>{author.role}</p>
                <p className="mt-[clamp(1.55rem,4.3vh,2.65rem)] max-w-[11em] font-editorial text-[clamp(2rem,5.35vw,3.5rem)] leading-[0.99] font-medium tracking-[-0.059em] text-balance lg:text-[clamp(2.1rem,2.78vw,3.4rem)]">
                  {headline.text} <em className="text-primary">{headline.emphasis}</em>.
                </p>
              </section>

              <section aria-labelledby="featured-project" className="order-3 self-start pt-5 lg:col-span-4 lg:col-start-9 lg:ml-2 lg:pt-[clamp(5rem,17.7vh,11rem)]">
                <div className="lg:pr-[clamp(0rem,1.65vw,2rem)] lg:pl-[clamp(1rem,2.15vw,2.6rem)]">
                  <p className={cn(label, labelRule)}>Featured project</p>
                  <h2 id="featured-project" className="mt-3.5">
                    <Button asChild variant="link" className={cn(editorialLink, "text-[clamp(2.8rem,3.75vw,4.8rem)]/none tracking-[-0.07em]")}>
                      <a href={featuredProject.url}>{featuredProject.title}<ArrowUpRight className="size-[0.58em] text-primary" aria-hidden="true" /></a>
                    </Button>
                  </h2>
                  {featuredProject.description && <p className="mt-3 text-[clamp(1rem,1.2vw,1.25rem)] leading-snug text-pretty lg:line-clamp-3">{featuredProject.description}</p>}
                  {featuredProject.topics.length > 0 && (
                    <>
                      <Separator className="mt-6 bg-foreground/35" />
                      <ul className="mt-3.5 flex flex-wrap gap-x-4 gap-y-2 lg:justify-between" aria-label="Project topics">
                        {featuredProject.topics.map((topic) => (
                          <li key={topic}><Badge variant="outline" className="h-auto border-0 p-0 text-[0.68rem] font-semibold tracking-[0.17em] uppercase">{topic}</Badge></li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
                <EditorialArtwork artwork="landscape" className="mt-4.5 aspect-3/1 h-auto w-full rounded-b-[0.65rem]" />
              </section>
            </div>

            <div className={cn("order-4 mt-8 grid grid-cols-1 items-start gap-y-10 pb-[clamp(2rem,4.2vh,3.5rem)] lg:mt-0 lg:pt-1", grid)}>
              <div className="lg:col-span-6 lg:pt-5">
                <Separator className="bg-foreground/35" />
                <div className="grid gap-5 pt-5 sm:grid-cols-[0.94fr_1.06fr] lg:gap-6">
                  <section aria-labelledby="now-building">
                    <h2 id="now-building" className={cn(label, labelDot)}>Now building</h2>
                    <Button asChild variant="link" className={cn(editorialLink, "mt-1.5 text-[clamp(2.25rem,3.1vw,3.55rem)]/none tracking-[-0.065em]")}>
                      <Link href="#work">{featuredProject.title}<ArrowRight className="size-[0.8em]" aria-hidden="true" /></Link>
                    </Button>
                  </section>
                  <section aria-labelledby="exploring" className="sm:border-l sm:border-foreground/35 sm:pl-[clamp(0.85rem,2.2vw,2.3rem)]">
                    <h2 id="exploring" className={cn(label, labelDot, "before:bg-link")}>Exploring</h2>
                    <p className="mt-2.5 max-w-64 text-[clamp(1rem,1.2vw,1.25rem)] leading-snug">{exploring}</p>
                  </section>
                </div>
              </div>

              {latestPost && (
                <section className="grid grid-cols-[minmax(4rem,23%)_minmax(0,1fr)] items-start gap-[clamp(0.8rem,1.8vw,1.85rem)] lg:col-span-4 lg:col-start-9 lg:-ml-[clamp(0rem,2vw,2.2rem)] lg:grid-cols-[minmax(5rem,27%)_minmax(0,1fr)]" aria-labelledby="latest-writing">
                  <EditorialArtwork artwork="writing" className="aspect-square h-auto w-full" />
                  <div className="min-w-0 pt-1">
                    <h2 id="latest-writing" className={cn(label, labelDot, labelRule, "after:w-auto after:grow")}>Latest writing</h2>
                    <Button asChild variant="link" className={cn(editorialLink, "mt-3 w-full justify-between text-left text-[clamp(1.55rem,1.9vw,2.15rem)] leading-[1.05] tracking-[-0.045em] whitespace-normal")}>
                      <Link href={`/blog/${latestPost.number}`}>
                        <span className="lg:line-clamp-3">{latestPost.title}</span><ArrowRight className="size-[0.8em]" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </section>
              )}
            </div>
            <div className="order-5 flex justify-end pb-3 lg:absolute lg:right-(--home-gutter) lg:bottom-1 lg:pb-0">
              <EditorialMotionToggle />
            </div>
          </div>
          <LandingSections {...projects} posts={posts.slice(0, 3)} />
        </main>
      </div>
    </EditorialMotion>
  );
}
