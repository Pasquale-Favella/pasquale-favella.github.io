import { AssistantProvider } from "@/components/assistant/assistant";
import { SiteControls } from "@/components/site-controls";
import { SiteFooter } from "@/components/site-footer";
import { getBlogSearchEntries } from "@/lib/blog";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const articles = await getBlogSearchEntries();

  return (
    <AssistantProvider>
      <div id="site-top" className="flex min-h-svh flex-col overflow-clip">
        <a href="#main-content" className="sr-only bg-background p-3 focus:not-sr-only focus:absolute focus:top-2 focus:left-(--site-gutter) focus:z-40">Skip to content</a>
        <SiteControls articles={articles} className="min-h-(--site-header-height) px-(--site-gutter)" />
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </div>
    </AssistantProvider>
  );
}
