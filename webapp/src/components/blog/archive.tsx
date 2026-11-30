"use client";

import { Layers3, Search, Tags } from "lucide-react";
import { debounce, parseAsInteger, parseAsString, useQueryStates } from "nuqs";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { siteConfig } from "@/config/site";
import { BlogPostList, type BlogPostSummary } from "./post-list";

type ArchivePost = BlogPostSummary & {
  body: string;
};

const pageSize = siteConfig.blog.archivePageSize;
const allTags = "All Tags";
const archiveQuery = {
  search: parseAsString.withDefault(""),
  tag: parseAsString.withDefault(allTags),
  page: parseAsInteger.withDefault(0),
};
const searchDebounce = debounce(250);
const tagOption = "min-h-9 rounded-lg pl-3 text-link focus:bg-secondary focus:text-foreground data-[state=checked]:bg-accent/65 data-[state=checked]:font-semibold data-[state=checked]:text-foreground";

export function BlogArchive({ posts }: { posts: readonly ArchivePost[] }) {
  const [{ search, tag, page: requestedPage }, setArchiveQuery] = useQueryStates(archiveQuery);
  const urlTag = tag || allTags;
  const tagKey = urlTag.toLowerCase();
  const showsAllTags = tagKey === allTags.toLowerCase();
  const tags = [...new Set(posts.flatMap((post) => post.tags))].sort();
  const matchingTag = tags.find((tag) => tag.toLowerCase() === tagKey);
  const selectedTag = showsAllTags ? "" : matchingTag ?? urlTag;
  const needle = search.toLowerCase();
  const filteredPosts = posts.filter((post) => {
    const matchesSearch = post.title.toLowerCase().includes(needle) || post.body.toLowerCase().includes(needle);
    return matchesSearch && (showsAllTags || post.tags.some((tag) => tag.toLowerCase() === tagKey));
  });

  const totalPages = Math.ceil(filteredPosts.length / pageSize);
  const page = Math.max(0, Math.min(requestedPage, totalPages - 1));
  const pagePosts = filteredPosts.slice(page * pageSize, (page + 1) * pageSize);

  function goToPage(nextPage: number) {
    void setArchiveQuery({ page: nextPage }, { history: "push" });
  }

  return (
    <div className="space-y-5">
      <div role="search" aria-label="Article filters" className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search articles</span>
          <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(event) => void setArchiveQuery({ search: event.target.value, page: 0 }, { limitUrlUpdates: searchDebounce })}
            placeholder="Search articles"
            className="h-11 rounded-xl border-border bg-background ps-9"
          />
        </label>
        <Select
          value={selectedTag || allTags}
          onValueChange={(value) => void setArchiveQuery({ tag: value === allTags ? null : value, page: 0 }, { history: "push" })}
        >
          <SelectTrigger aria-label="Filter articles by tag" className="min-h-11 w-full rounded-xl border-border bg-background px-3 text-base text-link data-open:border-link/60 data-open:bg-secondary sm:w-48 sm:shrink-0 sm:text-sm dark:bg-background dark:hover:bg-secondary dark:data-open:bg-secondary">
            <SelectValue>
              <Tags aria-hidden="true" className="mr-1 size-4 text-primary" />
              <span className="truncate">{selectedTag || "All tags"}</span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent
            position="popper"
            align="end"
            sideOffset={4}
            aria-label="Article tags"
            className="max-h-[min(22rem,var(--radix-select-content-available-height))] w-(--radix-select-trigger-width) rounded-2xl shadow-xl ring-border sm:w-56 motion-reduce:animate-none!"
          >
            <SelectGroup className="p-1.5">
              <SelectItem value={allTags} className={tagOption}>
                <Layers3 aria-hidden="true" className="mr-1 size-4" /> All tags
              </SelectItem>
            </SelectGroup>
            <SelectSeparator className="mx-2 my-0" />
            <SelectGroup className="p-1.5">
              <SelectLabel className="px-3 pt-2 pb-1 font-editorial text-xl leading-none tracking-tight text-primary">Topics</SelectLabel>
              {tags.map((tag) => <SelectItem key={tag} value={tag} className={tagOption}>{tag}</SelectItem>)}
              {selectedTag && !matchingTag && <SelectItem value={selectedTag} className={tagOption}>{selectedTag}</SelectItem>}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <p role="status" className="px-1 text-sm text-muted-foreground">
        {filteredPosts.length > 0
          ? `${filteredPosts.length} ${filteredPosts.length === 1 ? "article" : "articles"}${totalPages > 1 ? ` · Page ${page + 1} of ${totalPages}` : ""}`
          : "No articles found."}
      </p>

      {pagePosts.length > 0 ? (
        <BlogPostList posts={pagePosts} />
      ) : (search || selectedTag) && (
        <div className="space-y-3 rounded-lg border p-5 sm:p-6">
          <p className="text-sm text-muted-foreground">Try a different search or choose another tag.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void setArchiveQuery(null, { history: "push" })}
          >
            Clear filters
          </Button>
        </div>
      )}

      {totalPages > 1 && (
        <nav aria-label="Article pages" className="flex items-center justify-between gap-3">
          <Button type="button" variant="outline" size="lg" className="rounded-full" disabled={page === 0} onClick={() => goToPage(page - 1)}>
            Previous page
          </Button>
          <Button type="button" variant="outline" size="lg" className="rounded-full" disabled={page === totalPages - 1} onClick={() => goToPage(page + 1)}>
            Next page
          </Button>
        </nav>
      )}
    </div>
  );
}
