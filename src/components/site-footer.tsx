import { ArrowUp, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { InkArtwork } from "@/components/ink/editorial-motion";import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";

const footerLink = "group h-auto min-h-11 justify-start gap-2 px-0 text-base text-foreground hover:text-(--footer-accent) hover:no-underline";
const linkIcon = "size-4 text-(--footer-accent) motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5";

export function SiteFooter() {
  const { author, github, contact, navigation } = siteConfig;

  return (
    <footer id="site-footer" className="relative isolate text-foreground [--footer-accent:var(--primary)] [--footer-rule:var(--border)]">
      <InkArtwork artwork="panorama" className="ink-footer-panorama relative" />
      <div className="ink-footer-content relative px-(--site-gutter)">
        <div className="mx-auto max-w-360 pt-8 pb-5 sm:pt-12 sm:pb-7">
          <div className="grid gap-7 pb-8 sm:gap-9 sm:pb-11 lg:grid-cols-[minmax(0,1.6fr)_minmax(15rem,1fr)] lg:items-end lg:gap-14">
            <div>
              <Link href="/" className="inline-block rounded-sm pb-2 font-editorial text-[clamp(3rem,8vw,8rem)] leading-[0.88] tracking-[-0.075em] hover:text-(--footer-accent) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--footer-accent)">
                {author.name}
              </Link>
              <p className="mt-2 text-xs font-semibold tracking-[0.19em] text-(--footer-accent) uppercase sm:mt-4">{author.role}</p>
            </div>

            <nav aria-label="Footer" className="grid max-w-xl grid-cols-2 gap-x-5 sm:gap-x-8">
              {navigation.map(({ label, href }) => (
                <Button key={href} asChild variant="link" className={footerLink}><Link href={href}>{label}</Link></Button>
              ))}
              <Button asChild variant="link" className={footerLink}>
                <a href={`https://github.com/${github.owner}`}>GitHub <ArrowUpRight aria-hidden="true" className={linkIcon} /></a>
              </Button>
              <Button asChild variant="link" className={footerLink}>
                <a href={contact.linkedin}>LinkedIn <ArrowUpRight aria-hidden="true" className={linkIcon} /></a>
              </Button>
            </nav>
          </div>
          <div data-footer-end className="flex justify-end border-t border-(--footer-rule) pt-3">
            <Button asChild variant="link" className="group min-h-11 gap-3 px-0 text-foreground hover:text-(--footer-accent) hover:no-underline">
              <a href="#site-top">
                Back to top
                <span aria-hidden="true" className="grid size-8 place-items-center rounded-full border border-(--footer-rule) text-(--footer-accent) group-hover:border-(--footer-accent)">
                  <ArrowUp className="motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5" />
                </span>
              </a>
            </Button>
          </div>
        </div>
      </div>
    </footer>
  );
}
