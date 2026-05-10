import Parser from "rss-parser";
import { stripHtml } from "../utils/text.js";

export type ArticleInput = {
  sourceId: string;
  sourceName: string;
  title: string;
  url: string;
  summary?: string;
  publishedAt?: Date;
  rawContent?: string;
};

type FeedItem = {
  title?: string;
  link?: string;
  guid?: string;
  pubDate?: string;
  isoDate?: string;
  content?: string;
  contentSnippet?: string;
  summary?: string;
};

const parser = new Parser<object, FeedItem>({
  timeout: 15000,
});

export async function fetchRssArticles(params: {
  sourceId: string;
  sourceName: string;
  feedUrl: string;
}): Promise<ArticleInput[]> {
  const feed = await parser.parseURL(params.feedUrl);

  return feed.items
    .map((item) => {
      const title = item.title?.trim() ?? "";
      const url = (item.link ?? item.guid ?? "").trim();
      const rawContent = item.content ?? item.summary ?? item.contentSnippet;
      const summary = rawContent ? stripHtml(rawContent) : undefined;
      const publishedAt = parseDate(item.isoDate ?? item.pubDate);

      return {
        sourceId: params.sourceId,
        sourceName: params.sourceName,
        title,
        url,
        summary,
        publishedAt,
        rawContent,
      };
    })
    .filter((article) => article.title.length > 0 && article.url.length > 0);
}

function parseDate(value?: string): Date | undefined {
  if (!value) {
    return undefined;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}
