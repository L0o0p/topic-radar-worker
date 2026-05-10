import { closeDb } from "../db/client.js";
import { ensureDatabaseSchema } from "../db/migrate.js";
import { fetchRssArticles } from "../fetchers/rssFetcher.js";
import { saveArticle } from "../services/articleService.js";
import {
  listEnabledRssSources,
  markSourceChecked,
  seedConfiguredTopicsAndSources,
} from "../services/sourceService.js";
import { logger } from "../utils/logger.js";

type SyncStats = {
  fetched: number;
  inserted: number;
  duplicated: number;
  failedSources: number;
};

export async function syncArticles(): Promise<SyncStats> {
  await ensureDatabaseSchema();
  await seedConfiguredTopicsAndSources();

  const sources = await listEnabledRssSources();
  logger.info(`读取 sources：${sources.length} 个 RSS 来源`);

  const stats: SyncStats = {
    fetched: 0,
    inserted: 0,
    duplicated: 0,
    failedSources: 0,
  };

  for (const source of sources) {
    if (!source.feedUrl) {
      continue;
    }

    try {
      const articles = await fetchRssArticles({
        sourceId: source.id,
        sourceName: source.name,
        feedUrl: source.feedUrl,
      });

      logger.info(`${source.name} 抓到 ${articles.length} 条`);
      stats.fetched += articles.length;

      for (const article of articles) {
        const result = await saveArticle(article);
        if (result.inserted) {
          stats.inserted += 1;
        } else {
          stats.duplicated += 1;
        }
      }

      await markSourceChecked(source.id);
    } catch (error) {
      stats.failedSources += 1;
      logger.error(`${source.name} 抓取失败`, error);
    }
  }

  logger.info(`总共抓到 ${stats.fetched} 条文章`);
  logger.info(`新文章写入 ${stats.inserted} 条`);
  logger.info(`重复文章跳过 ${stats.duplicated} 条`);

  if (stats.failedSources > 0) {
    logger.warn(`失败来源 ${stats.failedSources} 个`);
  }

  return stats;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  syncArticles()
    .catch((error) => {
      logger.error("sync 执行失败", error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await closeDb();
      process.exit(process.exitCode ?? 0);
    });
}
