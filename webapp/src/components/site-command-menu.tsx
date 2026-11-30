"use client";

import { useHotkey } from "@tanstack/react-hotkeys";
import { ArrowUpRight, Search, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToggleTheme } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { siteConfig } from "@/config/site";

export function SiteCommandMenu() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const toggleTheme = useToggleTheme();
  const githubUrl = `https://github.com/${siteConfig.github.owner}`;

  useHotkey(siteConfig.keyboard.commandMenu, () => setOpen((value) => !value), {
    ignoreInputs: false,
    ignoreDefaultPrevented: true,
    requireReset: true,
  });

  function run(action: () => void) {
    setOpen(false);
    action();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="size-10 rounded-full border-border/60 bg-transparent text-muted-foreground hover:border-border hover:bg-accent/25 aria-expanded:bg-accent/25 dark:hover:bg-accent/25 md:w-auto md:gap-2 md:px-3 motion-reduce:transition-none"
          aria-label="Open command menu"
          aria-keyshortcuts="Control+K Meta+K"
        >
          <Search className="size-4" aria-hidden="true" />
          <Kbd className="hidden bg-transparent px-0 text-current md:inline-flex" aria-hidden="true">Ctrl / ⌘ K</Kbd>
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-0 overflow-hidden border-border bg-popover p-0 sm:max-w-xl" showCloseButton={false}>
        <DialogTitle className="sr-only">Command menu</DialogTitle>
        <DialogDescription className="sr-only">Find a page or action.</DialogDescription>
        <Command>
          <CommandInput placeholder="Search pages and actions…" aria-label="Search commands" />
          <CommandList>
            <CommandEmpty>No commands found.</CommandEmpty>
            <CommandGroup heading="Navigate">
              <CommandItem onSelect={() => run(() => router.push("/"))}>Home</CommandItem>
              {siteConfig.navigation.map(({ label, href }) => (
                <CommandItem key={href} onSelect={() => run(() => router.push(href))}>{label}</CommandItem>
              ))}
              <CommandItem value="GitHub profile" onSelect={() => run(() => window.location.assign(githubUrl))}>
                <ArrowUpRight aria-hidden="true" /> GitHub
              </CommandItem>
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Preferences">
              <CommandItem onSelect={() => run(toggleTheme)}>
                <Sun aria-hidden="true" /> Change theme
                <CommandShortcut><Kbd>{siteConfig.keyboard.toggleTheme}</Kbd></CommandShortcut>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
