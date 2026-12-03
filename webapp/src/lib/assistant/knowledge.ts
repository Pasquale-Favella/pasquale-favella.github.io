import "server-only";

import { getBlogPosts } from "@/lib/blog";
import { getLandingProjects } from "@/lib/projects";
import { assistantKnowledgeSchema, type AssistantKnowledge } from "./knowledge-types";

const excerptLength = 2200;

/** Reduces article Markdown to the prose a small model can read: no code, images, links or markup. */
function toPlainText(markdown: string) {
  return markdown
    .replace(/```(\w+)?[\s\S]*?```/g, (_, language?: string) => (language ? ` [${language} code example] ` : " [code example] "))
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "• ")
    .replace(/[*_~`]+/g, "")
    .replace(/\|/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function outline(markdown: string) {
  const withoutCode = markdown.replace(/```[\s\S]*?```/g, "");
  return [...withoutCode.matchAll(/^#{1,3}\s+(.+)$/gm)]
    .map(([, heading]) => toPlainText(heading))
    .filter(Boolean)
    .slice(0, 12);
}

function clip(text: string, length: number) {
  if (text.length <= length) return text;
  const cut = text.slice(0, length);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(". ") + 1, cut.lastIndexOf(" ")))}…`;
}

export async function getAssistantKnowledge(): Promise<AssistantKnowledge> {
  const [posts, { featured, work }] = await Promise.all([getBlogPosts(), getLandingProjects()]);

  // A malformed index fails the build instead of a visitor's chat.
  return assistantKnowledgeSchema.parse({
    generatedAt: new Date().toISOString(),
    articles: posts.map((post) => ({
      number: post.number,
      title: post.title,
      description: post.description,
      tags: post.tags,
      createdAt: post.createdAt,
      outline: outline(post.body),
      excerpt: clip(toPlainText(post.body), excerptLength),
    })),
    projects: [
      { ...featured, featured: true },
      ...work.map((project) => ({ ...project, featured: false })),
    ],
  } satisfies AssistantKnowledge);
}
