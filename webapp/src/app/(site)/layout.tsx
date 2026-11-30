import { SiteControls } from "@/components/site-controls";
import { SiteFooter } from "@/components/site-footer";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div id="site-top" className="mx-auto flex min-h-svh max-w-[120rem] flex-col overflow-clip">
      <a href="#main-content" className="sr-only bg-background p-3 focus:not-sr-only focus:absolute focus:top-2 focus:left-(--site-gutter) focus:z-40">Skip to content</a>
      <SiteControls className="min-h-(--site-header-height) px-(--site-gutter)" />
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </div>
  );
}
