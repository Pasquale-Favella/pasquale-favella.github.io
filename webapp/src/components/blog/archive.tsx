"use client";

import { Search } from "lucide-react";
import { debounce, parseAsInteger, parseAsString, useQueryStates } from "nuqs";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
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
            className="h-11 bg-background ps-9"
          />
        </label>
        <NativeSelect
          aria-label="Filter articles by tag"
          value={selectedTag}
          onChange={(event) => void setArchiveQuery({ tag: event.target.value || null, page: 0 }, { history: "push" })}
          className="w-full [&>select]:h-11 [&>select]:bg-background [&>select]:text-base sm:w-48 sm:[&>select]:text-sm"
        >
          <NativeSelectOption value="">All tags</NativeSelectOption>
          {tags.map((tag) => <NativeSelectOption key={tag} value={tag}>{tag}</NativeSelectOption>)}
          {selectedTag && !matchingTag && <NativeSelectOption value={selectedTag}>{selectedTag}</NativeSelectOption>}
        </NativeSelect>
      </div>

      <p role="status" className="text-sm text-muted-foreground">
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
          <Button type="button" variant="outline" size="lg" disabled={page === 0} onClick={() => goToPage(page - 1)}>
            Previous page
          </Button>
          <Button type="button" variant="outline" size="lg" disabled={page === totalPages - 1} onClick={() => goToPage(page + 1)}>
            Next page
          </Button>
        </nav>
      )}
    </div>
  );
}
