"use client";

import { useTheme } from "next-themes";

/** Switches between the light and dark themes. */
export function useToggleTheme() {
  const { resolvedTheme, setTheme } = useTheme();
  return () => setTheme(resolvedTheme === "dark" ? "light" : "dark");
}
