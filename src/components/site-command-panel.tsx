"use client";

import { Command as CommandPrimitive, defaultFilter } from "cmdk";
import { ArrowUpRight, BookOpen, BriefcaseBusiness, CornerDownLeft, GitCompareArrows, House, MessageSquareQuote, RotateCw, SearchX, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAssistant } from "@/hooks/use-assistant";
import { useBlogSearch } from "@/hooks/use-blog-search";
import { useToggleTheme } from "@/hooks/use-toggle-theme";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { siteConfig } from "@/config/site";

// Re-exported so the menu button can start the fetch from the same lazy chunk.
export { preloadBlogSearch } from "@/hooks/use-blog-search";

const recentArticleCount = 3;

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");
}

function filterCommand(value: string, search: string, keywords?: string[]) {
  const query = normalize(search);
  if (!query) return 1;
  if (!value.startsWith("article:") || !keywords) return defaultFilter(value, query, keywords);

  const [title, tags, description] = keywords.map(normalize);
  const words = query.split(" ");
  if (title === query) return 1;
  if (title.startsWith(query)) return 0.95;
  if (title.includes(query)) return 0.9;
  if (words.every((word) => title.includes(word))) return 0.85;
  if (words.every((word) => title.includes(word) || tags.includes(word))) return 0.75;
  return words.every((word) => title.includes(word) || tags.includes(word) || description.includes(word)) ? 0.6 : 0;
}

type SiteCommandPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: string;
  onQueryChange: (query: string) => void;
  /** Where focus goes back to on close, as Radix does for its own trigger. */
  returnFocus: (event: Event) => void;
};

/** The command menu itself: cmdk, the dialog and the article index load the first time it is asked for. */
export function SiteCommandPanel({ open, onOpenChange, query, onQueryChange, returnFocus }: SiteCommandPanelProps) {
  const { state, articles, refresh: refreshArticles } = useBlogSearch(open);
  const router = useRouter();
  const toggleTheme = useToggleTheme();
  const assistant = useAssistant();
  const githubUrl = `https://github.com/${siteConfig.github.owner}`;
  const isSearching = query.trim().length > 0;
  const visibleArticles = isSearching ? articles : articles.slice(0, recentArticleCount);

  function run(action: () => void) {
    onOpenChange(false);
    action();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={returnFocus} className="top-[min(12svh,7rem)] translate-y-0 gap-0 overflow-hidden rounded-2xl border-border bg-popover p-0 shadow-2xl sm:max-w-xl motion-reduce:animate-none!">
        <DialogTitle className="sr-only">Command menu</DialogTitle>
        <DialogDescription className="sr-only">Search articles by title, topic, or description. Use the arrow keys to browse and Enter to select.</DialogDescription>
        <Command
          filter={filterCommand}
          label="Search articles, pages, and actions"
          loop
          vimBindings={false}
          className="p-0 **:data-[slot=command-input-wrapper]:border-b **:data-[slot=command-input-wrapper]:border-border **:data-[slot=command-input-wrapper]:py-2 **:data-[slot=command-input-wrapper]:ps-3 **:data-[slot=command-input-wrapper]:pe-12 **:data-[slot=input-group]:h-10! **:data-[slot=input-group]:border-transparent **:data-[slot=input-group]:bg-transparent"
        >
          <CommandInput
            value={query}
            onValueChange={onQueryChange}
            placeholder="Search articles or commands…"
            className="text-base"
          />
          <CommandList className="max-h-[min(48dvh,25rem)] px-2 py-1.5">
            {state === "loading" && articles.length === 0 && (
              <CommandPrimitive.Loading label="Loading articles" className="px-2 py-3 text-sm text-muted-foreground">
                Loading articles…
              </CommandPrimitive.Loading>
            )}
            {state === "hasError" && (
              <CommandGroup heading="Articles">
                <CommandItem value="Retry loading articles" keywords={["articles", "blog", "retry"]} className="min-h-10 cursor-pointer" onSelect={refreshArticles}>
                  <RotateCw aria-hidden="true" /> Articles couldn’t load. Try again
                </CommandItem>
              </CommandGroup>
            )}
            <CommandEmpty className="px-4 py-8">
              <SearchX aria-hidden="true" className="mx-auto mb-2 size-5 text-primary" />
              <p className="font-editorial text-2xl">No results</p>
              <p className="mt-1 text-muted-foreground">Try a different title, topic, or command.</p>
            </CommandEmpty>
            {visibleArticles.length > 0 && (
              <CommandGroup heading={isSearching ? "Articles" : "Recent articles"}>
                {visibleArticles.map(({ number, title, description, tags }) => (
                  <CommandItem
                    key={number}
                    value={`article:${number}`}
                    keywords={[title, tags.join(" "), description]}
                    className="cursor-pointer items-start gap-3 px-2 py-2.5 data-selected:bg-accent/50"
                    onSelect={() => run(() => router.push(`/blog/${number}`))}
                  >
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-accent/40 text-primary">
                      <BookOpen aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-editorial text-xl leading-tight wrap-anywhere">{title}</span>
                      {description && <span className="mt-0.5 line-clamp-1 text-xs leading-relaxed text-muted-foreground">{description}</span>}
                      {tags.length > 0 && <span className="mt-1 block truncate text-xs font-medium text-link">{tags.join(" · ")}</span>}
                    </span>
                    <CommandShortcut aria-hidden="true" className="mt-1">
                      <ArrowUpRight className="size-4 text-primary" />
                    </CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandGroup heading="Navigate">
              <CommandItem className="min-h-10 cursor-pointer" onSelect={() => run(() => router.push("/"))}><House aria-hidden="true" /> Home</CommandItem>
              {siteConfig.navigation.map(({ label, href }) => {
                const isBlog = href === "/blog";
                const Icon = isBlog ? BookOpen : BriefcaseBusiness;
                return (
                  <CommandItem
                    key={href}
                    value={label}
                    keywords={isBlog ? ["blog", "archive", "articles"] : undefined}
                    className="min-h-10 cursor-pointer"
                    onSelect={() => run(() => router.push(href))}
                  >
                    <Icon aria-hidden="true" /> {label}
                  </CommandItem>
                );
              })}
              <CommandItem value="GitHub profile" className="min-h-10 cursor-pointer" onSelect={() => run(() => window.location.assign(githubUrl))}>
                <ArrowUpRight aria-hidden="true" /> GitHub
              </CommandItem>
            </CommandGroup>
            <CommandGroup heading="Tools">
              {siteConfig.tools.map(({ label, href, keywords }) => (
                <CommandItem key={href} value={label} keywords={[...keywords]} className="min-h-10 cursor-pointer" onSelect={() => run(() => router.push(href))}>
                  <GitCompareArrows aria-hidden="true" /> {label}
                </CommandItem>
              ))}
            </CommandGroup>
            {assistant.available && (
              <CommandGroup heading="Assistant">
                <CommandItem
                  value="Ask Pakybot"
                  keywords={["chat", "ai", "assistant", "question", "bot"]}
                  className="min-h-10 cursor-pointer"
                  onSelect={() => run(() => assistant.setOpen(true))}
                >
                  <MessageSquareQuote aria-hidden="true" /> Ask Pakybot
                  <CommandShortcut><Kbd>{siteConfig.keyboard.assistant}</Kbd></CommandShortcut>
                </CommandItem>
              </CommandGroup>
            )}
            <CommandGroup heading="Preferences">
              <CommandItem value="Change theme" keywords={["dark", "light", "appearance"]} className="min-h-10 cursor-pointer" onSelect={() => run(toggleTheme)}>
                <Sun aria-hidden="true" /> Change theme
                <CommandShortcut><Kbd>{siteConfig.keyboard.toggleTheme}</Kbd></CommandShortcut>
              </CommandItem>
            </CommandGroup>
          </CommandList>
          <div aria-hidden="true" className="hidden items-center gap-4 border-t border-border px-4 py-2.5 text-xs text-muted-foreground sm:flex">
            <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> Navigate</span>
            <span className="flex items-center gap-1"><Kbd><CornerDownLeft className="size-3" /></Kbd> Select</span>
            <span className="ml-auto flex items-center gap-1"><Kbd>Esc</Kbd> Close</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
