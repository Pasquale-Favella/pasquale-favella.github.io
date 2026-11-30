import Link from "next/link";
import { SiteCommandMenu } from "@/components/site-command-menu";
import { ThemeToggle } from "@/components/theme";
import { siteConfig } from "@/config/site";

export default function BlogLayout({ children }: LayoutProps<"/blog">) {
  return (
    <div className="mx-auto flex min-h-svh max-w-7xl flex-col px-5 sm:px-10">
      <a href="#main-content" className="sr-only rounded bg-card px-4 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:z-10">
        Skip to content
      </a>
      <header className="flex items-center justify-between gap-4 border-b border-border py-4">
        <Link href="/" aria-label={`${siteConfig.author.name}, home`} className="inline-flex min-h-11 items-center font-heading text-4xl leading-none tracking-tight text-foreground hover:text-primary">
          {siteConfig.author.monogram}
        </Link>
        <div className="flex items-center gap-3">
          <nav aria-label="Main navigation">
            <Link href="/blog" className="inline-flex min-h-11 items-center font-heading text-2xl underline-offset-4 hover:text-primary hover:underline">
              Writing
            </Link>
          </nav>
          <SiteCommandMenu />
          <ThemeToggle />
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm text-muted-foreground">
        <span>{siteConfig.author.name}</span>
        <a href={`https://github.com/${siteConfig.github.owner}`} className="text-link underline underline-offset-4 hover:text-primary">GitHub</a>
      </footer>
    </div>
  );
}
