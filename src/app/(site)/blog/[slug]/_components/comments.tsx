"use client";

import Giscus from "@giscus/react";
import { ArrowUpRight } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { useCommentsTheme } from "../_hooks/use-comments-theme";

const repo = `${siteConfig.github.owner}/${siteConfig.github.repo}` as const;
export function BlogComments({ title }: { title: string }) {
  const { resolvedTheme } = useTheme();
  const theme = useCommentsTheme(resolvedTheme === "dark");

  return (
    <section aria-labelledby="comments-heading" className="mt-16 border-t border-border pt-8 sm:mt-20 sm:pt-10">
      <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="comments-heading" className="font-editorial text-4xl leading-none tracking-[-0.065em] sm:text-5xl">Comments</h2>
        <Button asChild variant="link" className="min-h-11 gap-2 px-0 text-link hover:text-primary">
          <a href={`https://github.com/${repo}/discussions`}>GitHub Discussions <ArrowUpRight aria-hidden="true" /></a>
        </Button>
      </div>
      <div className="min-h-40">
        {theme && (
          <Giscus
            id="article-discussion"
            {...siteConfig.blog.comments}
            repo={repo}
            mapping="specific"
            term={`${siteConfig.author.name} | ${title}`}
            reactionsEnabled="1"
            inputPosition="bottom"
            lang={siteConfig.language}
            theme={theme}
            loading="lazy"
          />
        )}
      </div>
    </section>
  );
}
