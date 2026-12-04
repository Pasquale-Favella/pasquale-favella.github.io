"use client";

import { useHotkey } from "@tanstack/react-hotkeys";
import { Search } from "lucide-react";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { siteConfig } from "@/config/site";

// cmdk, the Radix dialog and the article index stay out of every page until the menu is first wanted:
// hovering or focusing the button starts loading them, the click or the shortcut opens the menu.
const loadModule = () => import("./site-command-panel");
const SiteCommandPanel = dynamic(() => loadModule().then((module) => module.SiteCommandPanel), { ssr: false });
const preload = () => void loadModule().then((module) => module.preloadBlogSearch());

/** The search button and its shortcut; the menu mounts the first time it opens and stays mounted after. */
export function SiteCommandMenu() {
  const [open, setOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  const [query, setQuery] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);

  function changeOpen(nextOpen: boolean) {
    if (nextOpen) {
      setQuery("");
      setRequested(true);
    }
    setOpen(nextOpen);
  }

  useHotkey(siteConfig.keyboard.commandMenu, () => changeOpen(!open), {
    ignoreInputs: false,
    ignoreDefaultPrevented: true,
    requireReset: true,
  });

  function returnFocus(event: Event) {
    event.preventDefault();
    trigger.current?.focus();
  }

  return (
    <>
      <Button
        ref={trigger}
        type="button"
        variant="ghost"
        className="size-10 rounded-full border-border/60 bg-transparent text-muted-foreground hover:border-border hover:bg-accent/25 aria-expanded:bg-accent/25 dark:hover:bg-accent/25 md:w-auto md:gap-2 md:px-3 motion-reduce:transition-none"
        aria-label="Search articles, pages, and actions"
        aria-keyshortcuts="Control+K Meta+K"
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={preload}
        onFocus={preload}
        onClick={() => changeOpen(true)}
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="hidden md:inline">Search</span>
        <Kbd className="hidden bg-transparent px-0 text-current md:inline-flex" aria-hidden="true">Ctrl / ⌘ K</Kbd>
      </Button>
      {requested && <SiteCommandPanel open={open} onOpenChange={changeOpen} query={query} onQueryChange={setQuery} returnFocus={returnFocus} />}
    </>
  );
}
