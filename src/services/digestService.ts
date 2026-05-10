import { desc, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { articles, digests, sources, topics } from "../db/schema.js";
import { colors } from "../utils/colors.js";
import { type DifyWorkflowResult, runDifyWorkflow } from "./difyClient.js";

const digestItemSchema = z.object({
  title: z.string(),
  url: z.string(),
  source: z.string(),
  summary: z.string(),
  why_it_matters: z.string(),
  action: z.string(),
  pressure_score: z.number().int().min(1).max(5),
});

export const digestSchema = z.object({
  title: z.string(),
  items: z.array(digestItemSchema),
  today_note: z.string(),
});

export type Digest = z.infer<typeof digestSchema>;

export type DigestArticleInput = {
  title: string;
  url: string;
  source: string;
  summary: string;
  published_at?: string;
};

export type GenerateDigestDebugInfo = {
  dbArticles: DigestArticleInput[];
  workflowPayload: ReturnType<typeof buildWorkflowPayload>;
  payloadText: string;
  difyResult: DifyWorkflowResult;
  digest: Digest;
};

export type GenerateDigestOptions = {
  onDebug?: (debugInfo: GenerateDigestDebugInfo) => void | Promise<void>;
};

const defaultDigestCandidateLimit = 12;
const defaultDifyPayloadLimit = 11000;
const defaultDifySummaryLimit = 300;

export async function loadDigestContext(topicId = "product-design", limit = 30) {
  const topic = await db.query.topics.findFirst({
    where: (table, { eq }) => eq(table.id, topicId),
  });

  if (!topic) {
    throw new Error(`Topic not found: ${topicId}. Run npm run sync first to seed topics and sources.`);
  }

  const rows = await db
    .select({
      title: articles.title,
      url: articles.url,
      source: sources.name,
      summary: articles.summary,
      rawContent: articles.rawContent,
      publishedAt: articles.publishedAt,
      createdAt: articles.createdAt,
    })
    .from(articles)
    .innerJoin(sources, sql`${sources.id} = ${articles.sourceId}`)
    .where(sql`${sources.topicId} = ${topicId}`)
    .orderBy(desc(sql`coalesce(${articles.publishedAt}, ${articles.createdAt})`))
    .limit(limit);

  return {
    topic,
    articles: rows.map((row): DigestArticleInput => {
      const summary = row.summary ?? row.rawContent ?? "";

      return {
        title: row.title,
        url: row.url,
        source: row.source,
        summary: truncate(summary, 700),
        published_at: row.publishedAt?.toISOString().slice(0, 10),
      };
    }),
  };
}

export async function generateDigest(topicId = "product-design", options: GenerateDigestOptions = {}): Promise<Digest> {
  const { topic, articles } = await loadDigestContext(topicId);

  if (articles.length === 0) {
    throw new Error("No articles found. Run npm run sync before generating a digest.");
  }

  const workflowPayload = buildWorkflowPayload(topic, articles);
  const payloadText = buildPayloadString(workflowPayload);

  const difyResult = await runDifyWorkflow({
    payload: payloadText,
  });

  const digest = parseDigestFromOutputs(difyResult.outputs);

  await options.onDebug?.({
    dbArticles: articles,
    workflowPayload,
    payloadText,
    difyResult,
    digest,
  });

  await db.insert(digests).values({
    topicId: topic.id,
    title: digest.title,
    contentJson: digest,
    status: "generated",
  });

  return digest;
}

function buildWorkflowPayload(
  topic: Awaited<ReturnType<typeof loadDigestContext>>["topic"],
  articles: DigestArticleInput[],
) {
  const candidateLimit = readPositiveIntEnv("DIGEST_CANDIDATE_LIMIT", defaultDigestCandidateLimit);
  const summaryLimit = readPositiveIntEnv("DIFY_SUMMARY_LIMIT", defaultDifySummaryLimit);

  return {
    topic: topic.name,
    user_preference: {
      prefer: topic.preferredKeywords,
      avoid: topic.excludeKeywords,
      tone: "低压，不鸡血",
    },
    max_items: topic.maxItems,
    items: articles.slice(0, candidateLimit).map((article) => ({
      ...article,
      summary: truncate(article.summary, summaryLimit),
    })),
  };
}

function buildPayloadString(payload: ReturnType<typeof buildWorkflowPayload>): string {
  const payloadLimit = readPositiveIntEnv("DIFY_PAYLOAD_LIMIT", defaultDifyPayloadLimit);

  for (let itemCount = payload.items.length; itemCount >= 3; itemCount -= 1) {
    const payloadText = JSON.stringify(
      {
        ...payload,
        items: payload.items.slice(0, itemCount),
      },
      null,
      2,
    );

    if (payloadText.length <= payloadLimit) {
      return payloadText;
    }
  }

  return JSON.stringify(
    {
      ...payload,
      items: payload.items.slice(0, 3).map((article) => ({
        ...article,
        summary: truncate(article.summary, 40),
      })),
    },
    null,
    2,
  );
}

export function parseDigestFromOutputs(outputs: Record<string, unknown>): Digest {
  if (typeof outputs.result !== "string") {
    throw new Error(`Dify outputs.result is required and must be a JSON string: ${JSON.stringify(outputs)}`);
  }

  return digestSchema.parse(JSON.parse(outputs.result));
}

export function printDigest(digest: Digest): void {
  console.log("");
  console.log(colors.green(colors.bold(digest.title)));
  console.log("");

  digest.items.forEach((item, index) => {
    console.log(colors.cyan(`${index + 1}. ${item.title}`));
    console.log(`${colors.dim("来源")}：${item.source}`);
    console.log(`${colors.dim("摘要")}：${item.summary}`);
    console.log(`${colors.dim("为什么值得看")}：${item.why_it_matters}`);
    console.log(`${colors.dim("建议动作")}：${item.action}`);
    console.log(`${colors.dim("压力指数")}：${item.pressure_score}/5`);
    console.log(`${colors.dim("链接")}：${item.url}`);
    console.log("");
  });

  console.log(colors.yellow("今日备注："));
  console.log(digest.today_note);
}

function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 3)}...`;
}

function readPositiveIntEnv(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}
