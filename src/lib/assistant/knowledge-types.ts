import { z } from "zod";

/**
 * The static index the assistant reads in the browser, written once per build. The schemas are the
 * single source of truth: the route validates what it writes, the browser validates what it reads,
 * and the tool outputs reuse the same shapes.
 */
export const assistantArticleSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
  createdAt: z.iso.datetime(),
  /** Section headings, in order. */
  outline: z.array(z.string()),
  /** The opening of the article as plain text, enough to summarise it. */
  excerpt: z.string(),
});

export const assistantProjectSchema = z.object({
  title: z.string(),
  url: z.url(),
  description: z.string().nullable(),
  topics: z.array(z.string()),
  featured: z.boolean(),
});

export const assistantKnowledgeSchema = z.object({
  generatedAt: z.iso.datetime(),
  articles: z.array(assistantArticleSchema),
  projects: z.array(assistantProjectSchema),
});

export type AssistantArticle = z.infer<typeof assistantArticleSchema>;
export type AssistantProject = z.infer<typeof assistantProjectSchema>;
export type AssistantKnowledge = z.infer<typeof assistantKnowledgeSchema>;

export const assistantKnowledgePath = "/assistant-knowledge.json";
