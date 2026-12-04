import { EditorialMotionToggle } from "@/components/ink/editorial-motion";
import { HeroCircuit } from "@/components/ink/hero-circuit";
import { PageOpenGraph } from "@/components/page-open-graph";
import { siteConfig } from "@/config/site";
import { getBlogPosts } from "@/lib/blog";
import { getLandingProjects } from "@/lib/projects";
import { pageMetadata } from "@/lib/site";
import { cn } from "@/lib/utils";
import { LandingSections } from "./_components/landing-sections";
import { StoryThread } from "./_components/story-thread";

const label = "flex items-center gap-3 font-sans text-[clamp(0.72rem,0.84vw,0.88rem)] font-semibold tracking-[0.22em] uppercase";

const title = "Home";
const description = "Pasquale Favella Blogfolio home";
export const metadata = pageMetadata(title, description);

export default async function Home() {
  const [posts, projects] = await Promise.all([getBlogPosts(), getLandingProjects()]);
  const { author, headline } = siteConfig;

  return (
    <>
      <PageOpenGraph title={title} description={description} />
      <main id="main-content" className="ink-landing relative [--landing-gap:clamp(3.5rem,6vw,6rem)]">
        <StoryThread />
        {/* The hero says who, and leaves the rest of the stage to the circuit, which runs out to the right and on down the page. */}
        <div className="ink-hero relative isolate mx-auto grid max-w-360 grid-cols-1 lg:flex lg:min-h-[clamp(32rem,calc(100svh-var(--site-header-height)-3rem),48rem)] lg:flex-col">
          <HeroCircuit scrub className="ink-hero-art order-2 -z-10" />
          <section aria-labelledby="author-name" className="order-1 pt-[clamp(1.8rem,6vh,4rem)] lg:max-w-[min(40%,36rem)] lg:pt-[clamp(4.2rem,11vh,8rem)]">
            <h1 id="author-name" className="ink-rise font-editorial text-[clamp(4.1rem,12.8vw,7.7rem)] leading-[0.85] font-medium tracking-[-0.075em] lg:text-[clamp(4.3rem,7.45vw,8.95rem)]">{author.firstName}<br />{author.lastName}</h1>
            <p className={cn(label, "ink-rise [--rise:2] mt-[1.65rem] gap-4 text-primary after:block after:h-px after:w-9 after:bg-current after:content-[''] lg:mt-[clamp(1.85rem,5.2vh,3.1rem)]")}>{author.role}</p>
            <p className="ink-rise [--rise:3] mt-[clamp(1.55rem,4.3vh,2.65rem)] max-w-[11em] font-editorial text-[clamp(2rem,5.35vw,3.5rem)] leading-[0.99] font-medium tracking-[-0.059em] text-balance lg:text-[clamp(2.1rem,2.78vw,3.4rem)]">
              {headline.text} <em className="text-primary">{headline.emphasis}</em>.
            </p>
          </section>
          <div className="ink-rise [--rise:5] order-3 mt-6 flex items-center justify-start gap-4 lg:mt-auto lg:pb-2">
            <EditorialMotionToggle />
          </div>
        </div>
        <div className="ink-lower-landing relative isolate">
          <LandingSections {...projects} posts={posts.slice(0, 3)} />
        </div>
      </main>
    </>
  );
}
