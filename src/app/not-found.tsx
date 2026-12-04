import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AssistantProvider } from "@/components/assistant/assistant";
import { EditorialMotionToggle } from "@/components/ink/editorial-motion";
import { HeroCircuit } from "@/components/ink/hero-circuit";
import { SiteControls } from "@/components/site-controls";
import { Button } from "@/components/ui/button";
import { getBlogSearchEntries } from "@/lib/blog";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

export default async function NotFound() {
  const articles = await getBlogSearchEntries();

  return (
    <AssistantProvider>
      <div className="flex min-h-svh flex-col overflow-clip">
        <a href="#main-content" className="sr-only bg-background p-3 focus:not-sr-only focus:absolute focus:top-2 focus:left-(--site-gutter) focus:z-40">Skip to content</a>
        <SiteControls articles={articles} className="min-h-(--site-header-height) px-(--site-gutter)" />
        <main id="main-content" className="relative isolate mx-auto flex w-full max-w-[calc(90rem+2*var(--site-gutter))] flex-1 items-center px-(--site-gutter) pt-10 pb-20 sm:pt-16 lg:pt-0">
          <HeroCircuit
            className="pointer-events-none absolute right-[-18%] bottom-0 -z-10 h-[50%] w-[115%] [mask-image:linear-gradient(transparent,black_20%,black_84%,transparent)] sm:right-[-12%] md:right-[-4%] lg:top-[-4rem] lg:h-[calc(100%+4rem)] lg:w-[75%] lg:[mask-image:radial-gradient(ellipse_at_62%_46%,black_44%,transparent_74%)]"
          />
          <div className="w-full lg:max-w-[52%]">
            <p aria-hidden="true" className="font-editorial text-[clamp(7.8rem,24vw,22rem)] leading-[0.71] tracking-[-0.1em]">4<span className="text-primary italic">0</span>4</p>
            <h1 className="mt-7 font-editorial text-[clamp(2.4rem,5.8vw,5rem)] leading-[0.93] tracking-[-0.065em] sm:mt-10">Page not found</h1>
            <p className="mt-4 max-w-[35ch] text-base leading-relaxed text-muted-foreground sm:text-lg">The page you’re looking for may have moved or been removed.</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 sm:mt-8">
              <Button asChild className="min-h-11 rounded-full px-4">
                <Link href="/"><ArrowLeft aria-hidden="true" /> Back home</Link>
              </Button>
              <Button asChild variant="link" className="min-h-11 px-0 text-link hover:text-primary">
                <Link href="/blog">Browse writing <ArrowRight aria-hidden="true" /></Link>
              </Button>
            </div>
          </div>
          <div className="absolute right-(--site-gutter) bottom-5"><EditorialMotionToggle /></div>
        </main>
      </div>
    </AssistantProvider>
  );
}
