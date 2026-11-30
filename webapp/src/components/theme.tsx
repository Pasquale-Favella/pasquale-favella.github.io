"use client";

import { useHotkey } from "@tanstack/react-hotkeys";
import { Moon, Sun } from "lucide-react";
import { ThemeProvider, useTheme } from "next-themes";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";

export function useToggleTheme() {
  const { resolvedTheme, setTheme } = useTheme();
  return () => setTheme(resolvedTheme === "dark" ? "light" : "dark");
}

function ThemeShortcut() {
  const toggleTheme = useToggleTheme();
  useHotkey(siteConfig.keyboard.toggleTheme, toggleTheme, {
    ignoreInputs: true,
    ignoreDefaultPrevented: true,
    requireReset: true,
  });
  return null;
}

export function AppTheme({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <ThemeShortcut />
      {children}
    </ThemeProvider>
  );
}

export function ThemeToggle() {
  const toggleTheme = useToggleTheme();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-10 motion-reduce:transition-none"
      aria-label="Change theme"
      aria-keyshortcuts={siteConfig.keyboard.toggleTheme}
      title={`Change theme (${siteConfig.keyboard.toggleTheme})`}
      onClick={toggleTheme}
    >
      <Moon className="size-[1.125rem] dark:hidden" aria-hidden="true" />
      <Sun className="hidden size-[1.125rem] dark:block" aria-hidden="true" />
    </Button>
  );
}
