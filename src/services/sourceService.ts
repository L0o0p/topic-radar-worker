import { eq } from "drizzle-orm";
import { sources as configuredSources } from "../config/sources.js";
import { topics as configuredTopics } from "../config/topics.js";
import { db } from "../db/client.js";
import { sources, topics } from "../db/schema.js";

export async function seedConfiguredTopicsAndSources(): Promise<void> {
  for (const topic of configuredTopics) {
    await db
      .insert(topics)
      .values({
        id: topic.id,
        name: topic.name,
        description: topic.description,
        preferredKeywords: [...topic.preferredKeywords],
        excludeKeywords: [...topic.excludeKeywords],
        frequency: topic.frequency,
        maxItems: topic.maxItems,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: topics.id,
        set: {
          name: topic.name,
          description: topic.description,
          preferredKeywords: [...topic.preferredKeywords],
          excludeKeywords: [...topic.excludeKeywords],
          frequency: topic.frequency,
          maxItems: topic.maxItems,
          updatedAt: new Date(),
        },
      });
  }

  for (const source of configuredSources) {
    await db
      .insert(sources)
      .values({
        id: source.id,
        topicId: source.topicId,
        name: source.name,
        url: source.url,
        feedUrl: source.feedUrl,
        type: source.type,
        language: source.language,
        reason: source.reason,
        qualityScore: source.qualityScore.toFixed(2),
        noiseScore: source.noiseScore.toFixed(2),
        enabled: source.enabled,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: sources.id,
        set: {
          topicId: source.topicId,
          name: source.name,
          url: source.url,
          feedUrl: source.feedUrl,
          type: source.type,
          language: source.language,
          reason: source.reason,
          qualityScore: source.qualityScore.toFixed(2),
          noiseScore: source.noiseScore.toFixed(2),
          enabled: source.enabled,
          updatedAt: new Date(),
        },
      });
  }
}

export async function listEnabledRssSources() {
  return db.query.sources.findMany({
    where: (table, { and, eq, isNotNull }) => and(eq(table.enabled, true), isNotNull(table.feedUrl)),
    orderBy: (table, { asc }) => asc(table.id),
  });
}

export async function markSourceChecked(sourceId: string): Promise<void> {
  await db.update(sources).set({ lastCheckedAt: new Date(), updatedAt: new Date() }).where(eq(sources.id, sourceId));
}
