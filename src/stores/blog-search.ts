import { atom } from "jotai";
import { atomWithRefresh, unwrap } from "jotai/utils";
import type { BlogSearchEntry } from "@/lib/blog";

/** Written to out/blog-search.json by the static export (see app/blog-search.json/route.ts). */
const blogSearchPath = "/blog-search.json";

/**
 * The article index for the command menu, fetched on first read and then kept in the store for the
 * rest of the visit, on every page. Writing to it (with no arguments) fetches it again.
 */
export const blogSearchAtom = atomWithRefresh(async () => {
  const response = await fetch(blogSearchPath);
  if (!response.ok) throw new Error(`${blogSearchPath} answered ${response.status}`);
  return (await response.json()) as readonly BlogSearchEntry[];
});

export type BlogSearchState =
  | { state: "loading"; articles: readonly BlogSearchEntry[] }
  | { state: "hasData"; articles: readonly BlogSearchEntry[] }
  | { state: "hasError"; articles: readonly BlogSearchEntry[] };

const settledAtom = atom(async (get): Promise<BlogSearchState> => {
  try {
    return { state: "hasData", articles: await get(blogSearchAtom) };
  } catch {
    return { state: "hasError", articles: [] };
  }
});

/**
 * The index as a loadable: Jotai 3 dropped `loadable`, so it is rebuilt from `unwrap`. It never
 * suspends or throws; while a refetch runs it keeps showing the articles it already had.
 */
export const blogSearchLoadableAtom = unwrap(settledAtom, (previous): BlogSearchState => ({ state: "loading", articles: previous?.articles ?? [] }));
