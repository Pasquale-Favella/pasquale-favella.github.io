import { z } from "zod";
import { assistantArticleSchema, assistantKnowledgePath, assistantKnowledgeSchema, type AssistantArticle, type AssistantKnowledge } from "@/lib/assistant/knowledge-types";

let knowledge: Promise<AssistantKnowledge> | undefined;

/** Reads the index the build wrote next to the pages. The browser caches it like any other static file. */
export function loadKnowledge() {
  knowledge ??= fetch(assistantKnowledgePath)
    .then((response) => {
      if (!response.ok) throw new Error(`Could not load the article index (${response.status}).`);
      return response.json();
    })
    .then((data: unknown) => assistantKnowledgeSchema.parse(data))
    .catch((error: unknown) => {
      knowledge = undefined;
      throw error;
    });
  return knowledge;
}

export function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

const stopWords = new Set(
  "a an and are about article articles blog did does for from has have he him his how i in is it me of on or post posts pasquale written wrote write the to what which who why with you your il la lo le gli di da del della che cosa ha su per un una scritto articolo articoli".split(" "),
);

function terms(text: string) {
  return normalize(text).split(/[^\p{L}\p{N}+#.]+/u).filter((term) => term.length > 1 && !stopWords.has(term));
}

/** A weighted keyword match: titles and tags count most, the excerpt least. Recency breaks ties. */
export function searchArticles(articles: readonly AssistantArticle[], query: string, limit: number) {
  const words = terms(query);
  if (words.length === 0) return [];

  return articles
    .map((article, position) => {
      const title = normalize(article.title);
      const tags = normalize(article.tags.join(" "));
      const description = normalize(article.description);
      const outline = normalize(article.outline.join(" "));
      const excerpt = normalize(article.excerpt);
      let score = 0;
      for (const word of words) {
        if (title.includes(word)) score += 6;
        if (tags.includes(word)) score += 5;
        if (outline.includes(word)) score += 3;
        if (description.includes(word)) score += 2;
        if (excerpt.includes(word)) score += 1;
      }
      return { article, score: score - position * 0.01 };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ article }) => article);
}

export function articleUrl(number: number) {
  return `/blog/${number}`;
}

/** What a tool hands back for each article: enough to cite and link it, without the full excerpt. */
export const articleSummarySchema = assistantArticleSchema
  .pick({ number: true, title: true, tags: true, description: true })
  .extend({ url: z.string().startsWith("/blog/"), date: z.iso.date() });

export type ArticleSummary = z.infer<typeof articleSummarySchema>;

export function articleSummary(article: AssistantArticle): ArticleSummary {
  return {
    number: article.number,
    title: article.title,
    url: articleUrl(article.number),
    date: article.createdAt.slice(0, 10),
    tags: article.tags,
    description: article.description,
  };
}
