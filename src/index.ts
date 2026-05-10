import { sources } from "./config/sources.js";
import { fetchRssArticles } from "./fetchers/rssFetcher.js";
import { logger } from "./utils/logger.js";

async function main(): Promise<void> {
  const rssSources = sources.filter((source) => source.enabled && source.feedUrl);
  let total = 0;

  for (const source of rssSources) {
    try {
      const articles = await fetchRssArticles({
        sourceId: source.id,
        sourceName: source.name,
        feedUrl: source.feedUrl as string,
      });

      total += articles.length;
      logger.info(`${source.name} 抓到 ${articles.length} 条`);
    } catch (error) {
      logger.error(`${source.name} 抓取失败`, error);
    }
  }

  logger.info(`总共抓到 ${total} 条文章`);
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    logger.error("dev 执行失败", error);
    process.exit(1);
  });
