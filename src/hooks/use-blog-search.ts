"use client";

import { useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";
import { appStore } from "@/stores/app-store";
import { blogSearchAtom, blogSearchLoadableAtom } from "@/stores/blog-search";

/** Starts fetching the article index before anyone asks for it (on hover, say); it never throws. */
export const preloadBlogSearch = () => void appStore.get(blogSearchLoadableAtom);

/**
 * The article index for search: its loading state, the articles and a way to fetch it again. While
 * `active` (the menu is open) a failed fetch is retried once, each time it turns on.
 */
export function useBlogSearch(active = true) {
  const { state, articles } = useAtomValue(blogSearchLoadableAtom);
  const refresh = useSetAtom(blogSearchAtom);

  useEffect(() => {
    if (active && state === "hasError") refresh();
    // Only when it turns active: retrying on every failure would loop while offline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return { state, articles, refresh: () => refresh() };
}
