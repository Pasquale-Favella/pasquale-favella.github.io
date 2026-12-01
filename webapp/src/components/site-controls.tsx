"use client";

import { motion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { SiteCommandMenu } from "@/components/site-command-menu";
import { ThemeToggle } from "@/components/theme";
import { siteConfig } from "@/config/site";
import type { BlogSearchEntry } from "@/lib/blog";
import { cn } from "@/lib/utils";

export function SiteControls({ articles, className }: { articles: readonly BlogSearchEntry[]; className?: string }) {
  const { scrollY } = useScroll();
  const opacity = useTransform(scrollY, [0, 98], [0, 1]);
  const offset = useTransform(scrollY, [0, 98], [0, -5]);

  return (
    <header className={cn("sticky top-0 z-30 flex items-center", className)}>
      <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 border-b border-border/75 bg-background/90 backdrop-blur-md motion-reduce:opacity-100!" style={{ opacity }} />
      <motion.div className="relative mx-auto flex w-full max-w-360 items-center justify-between gap-4 motion-reduce:transform-none!" style={{ y: offset }}>
        <Link href="/" aria-label={`${siteConfig.author.name} home`} className="inline-flex min-h-11 min-w-11 items-center font-editorial text-3xl leading-none tracking-[-0.09em] hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:text-4xl">
          {siteConfig.author.monogram}
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <SiteCommandMenu articles={articles} />
          <ThemeToggle />
        </div>
      </motion.div>
    </header>
  );
}
