import "server-only";

import frontMatter from "front-matter";
import { cache } from "react";
import { siteConfig } from "@/config/site";
import { github, githubHeaders } from "@/lib/github";

const publicationLabel = siteConfig.blog.publicationLabel.toLowerCase();

export type BlogPost = {
  number: number;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  description: string;
  metaDescription: string;
};

export type BlogSearchEntry = Pick<BlogPost, "number" | "title" | "description" | "tags">;

function excerpt(text: string) {
  const description = text.replace(/\s+/g, " ").trim();
  if (description.length <= 160) return description;

  const shortened = description.slice(0, 159);
  const lastSpace = shortened.lastIndexOf(" ");
  return `${lastSpace > 0 ? shortened.slice(0, lastSpace) : shortened}…`;
}

function parseArticle(markdown: string, plainText: string, number: number) {
  try {
    const content = frontMatter<{ description?: unknown }>(markdown, { allowUnsafe: false });
    const description = content.attributes?.description;
    const bodyText = content.frontmatter ? content.body : plainText || content.body;
    const excerptSource = typeof description === "string" && description.trim() ? description : bodyText;
    return { body: content.body, description: excerpt(excerptSource) };
  } catch {
    console.warn(`Invalid YAML front matter in blog issue #${number}.`);
    return { body: markdown, description: excerpt(plainText || markdown) };
  }
}

async function fetchBlogPosts(): Promise<BlogPost[]> {
  const issues = await github.paginate(github.rest.issues.listForRepo, {
    owner: siteConfig.github.owner,
    repo: siteConfig.github.repo,
    labels: siteConfig.blog.publicationLabel,
    state: "closed",
    sort: "created",
    direction: "desc",
    per_page: 100,
    headers: githubHeaders("application/vnd.github.full+json"),
  });

  const posts = new Map<number, BlogPost>();
  for (const issue of issues) {
    if (issue.pull_request || issue.state !== "closed" || posts.has(issue.number)) continue;

    const labels = issue.labels.flatMap((label) => (typeof label === "string" ? label : label.name) || []);
    if (!labels.some((label) => label.toLowerCase() === publicationLabel)) continue;

    const markdown = issue.body ?? "";
    const article = parseArticle(markdown, issue.body_text ?? "", issue.number);
    posts.set(issue.number, {
      ...article,
      number: issue.number,
      title: issue.title,
      // The legacy blog takes everything before the first period in the raw issue body.
      metaDescription: markdown.split(".", 1)[0].trim(),
      createdAt: issue.created_at,
      updatedAt: issue.updated_at,
      tags: labels.filter((label) => label.toLowerCase() !== publicationLabel),
    });
  }

  return [...posts.values()];
}

let buildPosts: Promise<BlogPost[]> | undefined;

export const getBlogPosts = cache(() => {
  if (process.env.NODE_ENV !== "production") return fetchBlogPosts();

  // Share the result within each build worker and fetch it again on the next build.
  return buildPosts ??= fetchBlogPosts().catch((error: unknown) => {
    buildPosts = undefined;
    throw error;
  });
});

export const getBlogSearchEntries = cache(async (): Promise<BlogSearchEntry[]> => {
  const posts = await getBlogPosts();
  return posts.map(({ number, title, description, tags }) => ({ number, title, description, tags }));
});
