import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const topics = pgTable("topics", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  preferredKeywords: jsonb("preferred_keywords").$type<string[]>().notNull(),
  excludeKeywords: jsonb("exclude_keywords").$type<string[]>().notNull(),
  frequency: text("frequency").notNull(),
  maxItems: integer("max_items").notNull(),
  createdAt: timestamp("created_at", { withTimezone: false }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: false }).defaultNow().notNull(),
});

export const sources = pgTable("sources", {
  id: text("id").primaryKey(),
  topicId: text("topic_id")
    .notNull()
    .references(() => topics.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  url: text("url").notNull(),
  feedUrl: text("feed_url"),
  type: text("type").notNull(),
  language: text("language").notNull(),
  reason: text("reason").notNull(),
  qualityScore: numeric("quality_score", { precision: 4, scale: 2 }).notNull(),
  noiseScore: numeric("noise_score", { precision: 4, scale: 2 }).notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: false }),
  createdAt: timestamp("created_at", { withTimezone: false }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: false }).defaultNow().notNull(),
});

export const articles = pgTable("articles", {
  id: uuid("id").defaultRandom().primaryKey(),
  sourceId: text("source_id")
    .notNull()
    .references(() => sources.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  url: text("url").notNull().unique(),
  contentHash: text("content_hash").notNull(),
  summary: text("summary"),
  rawContent: text("raw_content"),
  publishedAt: timestamp("published_at", { withTimezone: false }),
  fetchedAt: timestamp("fetched_at", { withTimezone: false }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: false }).defaultNow().notNull(),
});

export const digests = pgTable("digests", {
  id: uuid("id").defaultRandom().primaryKey(),
  topicId: text("topic_id")
    .notNull()
    .references(() => topics.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  contentJson: jsonb("content_json").$type<Record<string, unknown>>().notNull(),
  pushedAt: timestamp("pushed_at", { withTimezone: false }),
  status: text("status").notNull(),
  createdAt: timestamp("created_at", { withTimezone: false }).defaultNow().notNull(),
});

export const feedbacks = pgTable("feedbacks", {
  id: uuid("id").defaultRandom().primaryKey(),
  topicId: text("topic_id")
    .notNull()
    .references(() => topics.id, { onDelete: "cascade" }),
  articleId: uuid("article_id").references(() => articles.id, { onDelete: "set null" }),
  sourceId: text("source_id").references(() => sources.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at", { withTimezone: false }).defaultNow().notNull(),
});

export type Topic = typeof topics.$inferSelect;
export type NewTopic = typeof topics.$inferInsert;
export type Source = typeof sources.$inferSelect;
export type NewSource = typeof sources.$inferInsert;
export type Article = typeof articles.$inferSelect;
export type NewArticle = typeof articles.$inferInsert;
