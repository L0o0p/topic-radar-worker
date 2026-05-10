import { articles } from "../db/schema.js";
import type { ArticleInput } from "../fetchers/rssFetcher.js";
import { sha256 } from "../utils/hash.js";
import { db } from "../db/client.js";

export type SaveArticleResult = {
  inserted: boolean;
};

export async function saveArticle(article: ArticleInput): Promise<SaveArticleResult> {
  const contentForHash = [article.title, article.url, article.summary ?? article.rawContent ?? ""].join("\n");
  const inserted = await db
    .insert(articles)
    .values({
      sourceId: article.sourceId,
      title: article.title,
      url: article.url,
      contentHash: sha256(contentForHash),
      summary: article.summary,
      rawContent: article.rawContent,
      publishedAt: article.publishedAt,
      fetchedAt: new Date(),
    })
    .onConflictDoNothing({
      target: articles.url,
    })
    .returning({ id: articles.id });

  return { inserted: inserted.length > 0 };
}
