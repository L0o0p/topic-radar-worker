import { desc, sql } from "drizzle-orm";
import { closeDb, db } from "../db/client.js";
import { articles, sources } from "../db/schema.js";

const DEFAULT_LIMIT = 20;

export async function listArticles(limit = DEFAULT_LIMIT): Promise<void> {
  const rows = await db
    .select({
      sourceName: sources.name,
      title: articles.title,
      url: articles.url,
      publishedAt: articles.publishedAt,
      createdAt: articles.createdAt,
      summary: articles.summary,
    })
    .from(articles)
    .innerJoin(sources, sql`${sources.id} = ${articles.sourceId}`)
    .orderBy(desc(sql`coalesce(${articles.publishedAt}, ${articles.createdAt})`))
    .limit(limit);

  if (rows.length === 0) {
    console.log("articles 表目前没有数据。先运行 npm run sync。");
    return;
  }

  rows.forEach((article, index) => {
    const date = article.publishedAt?.toISOString().slice(0, 10) ?? "unknown date";
    const summary = article.summary ? `\n   ${truncate(article.summary, 180)}` : "";

    console.log(`${index + 1}. ${article.title}`);
    console.log(`   来源：${article.sourceName} | 时间：${date}`);
    console.log(`   链接：${article.url}${summary}`);
    console.log("");
  });
}

function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 3)}...`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const limit = Number(process.argv[2] ?? DEFAULT_LIMIT);

  listArticles(Number.isFinite(limit) ? limit : DEFAULT_LIMIT)
    .catch((error) => {
      console.error("读取 articles 失败");
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await closeDb();
      process.exit(process.exitCode ?? 0);
    });
}
