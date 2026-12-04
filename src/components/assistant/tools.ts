import { tool, type InferUITools, type UIMessage } from "ai";
import { z } from "zod";
import { assistantArticleSchema } from "@/lib/assistant/knowledge-types";
import { articleSummary, articleSummarySchema, loadKnowledge, normalize, searchArticles, type ArticleSummary } from "./knowledge";

// Small models send numbers as strings now and then, so every numeric input is coerced.
const limit = z.coerce.number().int().min(1).max(6).optional().describe("How many articles to return, 3 if omitted.");

const articleListSchema = z.object({
  total: z.number().int().nonnegative(),
  articles: z.array(articleSummarySchema),
});

const readArticleOutputSchema = z.discriminatedUnion("found", [
  articleSummarySchema.extend(assistantArticleSchema.pick({ outline: true, excerpt: true }).shape).extend({ found: z.literal(true) }),
  z.object({ found: z.literal(false), number: z.number().int(), message: z.string() }),
]);

/*
 * What the model reads back. The UI gets each tool's full output (cards, outlines, links); the model
 * gets a few plain lines, because small models lose the thread, and slow down, as their context grows.
 */
const modelExcerptLength = 1400;

function clip(text: string, length: number) {
  return text.length <= length ? text : `${text.slice(0, text.lastIndexOf(" ", length))}…`;
}

function articleLine(article: ArticleSummary) {
  const tags = article.tags.length ? ` · ${article.tags.join(", ")}` : "";
  return `- [${article.title}](${article.url}) · ${article.date}${tags}\n  ${clip(article.description, 160)}`;
}

function articleList(heading: string, articles: readonly ArticleSummary[], empty: string) {
  return { type: "text" as const, value: articles.length ? `${heading}\n${articles.map(articleLine).join("\n")}` : empty };
}

/**
 * The tools run in the browser against the static index: no request leaves the page except the
 * one-off download of the index file itself. Input and output schemas type both the model contract
 * and the tool parts the UI renders.
 */
export const assistantTools = {
  searchArticles: tool({
    description: "Search Pasquale's blog articles by topic, technology or keyword. Use it for any question about what he has written.",
    inputSchema: z.object({
      query: z.string().trim().min(1).describe("Keywords, for example 'kafka streaming' or 'react hooks'."),
      limit,
    }),
    outputSchema: articleListSchema.extend({ query: z.string() }),
    execute: async ({ query, limit = 3 }) => {
      const { articles } = await loadKnowledge();
      const results = searchArticles(articles, query, limit).map(articleSummary);
      return { query, total: results.length, articles: results };
    },
    toModelOutput: ({ output }) =>
      articleList(
        `${output.total} article${output.total === 1 ? "" : "s"} match "${output.query}":`,
        output.articles,
        `No article matches "${output.query}". Say so, and suggest browsing the archive at /blog.`,
      ),
  }),
  readArticle: tool({
    description: "Read one blog article by its number, to summarise it or answer questions about its content.",
    inputSchema: z.object({
      number: z.coerce.number().int().positive().describe("The article number, as in /blog/31."),
    }),
    outputSchema: readArticleOutputSchema,
    execute: async ({ number }): Promise<z.infer<typeof readArticleOutputSchema>> => {
      const { articles } = await loadKnowledge();
      const article = articles.find((entry) => entry.number === number);
      if (!article) return { found: false, number, message: `There is no article #${number}.` };
      return { found: true, ...articleSummary(article), outline: article.outline, excerpt: article.excerpt };
    },
    toModelOutput: ({ output }) => ({
      type: "text",
      value: output.found
        ? [
            `[${output.title}](${output.url}) · ${output.date}${output.tags.length ? ` · ${output.tags.join(", ")}` : ""}`,
            output.outline.length ? `Sections: ${output.outline.join("; ")}` : "",
            `Opening: ${clip(output.excerpt, modelExcerptLength)}`,
          ].filter(Boolean).join("\n")
        : output.message,
    }),
  }),
  listArticles: tool({
    description: "List Pasquale's most recent blog articles, optionally only those with a tag.",
    inputSchema: z.object({
      tag: z.string().trim().optional().describe("Only articles with this tag, for example 'java'."),
      limit,
    }),
    outputSchema: articleListSchema.extend({ tag: z.string().nullable(), tags: z.array(z.string()) }),
    execute: async ({ tag, limit = 3 }) => {
      const { articles } = await loadKnowledge();
      const wanted = tag ? normalize(tag) : undefined;
      const matches = wanted ? articles.filter((article) => article.tags.some((name) => normalize(name).includes(wanted))) : articles;
      const tags = [...new Set(articles.flatMap((article) => article.tags))].sort();
      return { tag: tag ?? null, total: matches.length, articles: matches.slice(0, limit).map(articleSummary), tags };
    },
    toModelOutput: ({ output }) =>
      articleList(
        output.tag ? `Latest articles tagged "${output.tag}" (${output.total} in total):` : `Latest articles (${output.total} in total):`,
        output.articles,
        // Only an unknown tag needs the full tag list, so the model can suggest a real one.
        `No article is tagged "${output.tag}". Existing tags: ${output.tags.join(", ")}.`,
      ),
  }),
};

export type AssistantTools = typeof assistantTools;

/** The data parts the transport streams beside the reply, validated by the Chat as they arrive. */
export const assistantDataPartSchemas = {
  modelDownloadProgress: z.object({
    status: z.enum(["downloading", "complete", "error"]),
    progress: z.number().min(0).max(100).optional(),
    message: z.string(),
  }),
  notification: z.object({
    message: z.string(),
    level: z.enum(["info", "warning", "error"]),
  }),
};

type AssistantDataParts = { [name in keyof typeof assistantDataPartSchemas]: z.infer<(typeof assistantDataPartSchemas)[name]> };

/** Per-reply metadata: how long the model spent thinking and researching before it answered. */
export const assistantMetadataSchema = z.object({
  thoughtMs: z.number().nonnegative().optional(),
});

export type AssistantUIMessage = UIMessage<z.infer<typeof assistantMetadataSchema>, AssistantDataParts, InferUITools<AssistantTools>>;
