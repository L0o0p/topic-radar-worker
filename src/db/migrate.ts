import { sql } from "drizzle-orm";
import { db } from "./client.js";

export async function ensureDatabaseSchema(): Promise<void> {
  await db.execute(sql`create extension if not exists pgcrypto;`);

  await db.execute(sql`
    create table if not exists topics (
      id text primary key,
      name text not null,
      description text not null,
      preferred_keywords jsonb not null,
      exclude_keywords jsonb not null,
      frequency text not null,
      max_items integer not null,
      created_at timestamp not null default now(),
      updated_at timestamp not null default now()
    );
  `);

  await db.execute(sql`
    create table if not exists sources (
      id text primary key,
      topic_id text not null references topics(id) on delete cascade,
      name text not null,
      url text not null,
      feed_url text,
      type text not null,
      language text not null,
      reason text not null,
      quality_score numeric(4, 2) not null,
      noise_score numeric(4, 2) not null,
      enabled boolean not null default true,
      last_checked_at timestamp,
      created_at timestamp not null default now(),
      updated_at timestamp not null default now()
    );
  `);

  await db.execute(sql`
    create table if not exists articles (
      id uuid primary key default gen_random_uuid(),
      source_id text not null references sources(id) on delete cascade,
      title text not null,
      url text not null unique,
      content_hash text not null,
      summary text,
      raw_content text,
      published_at timestamp,
      fetched_at timestamp not null default now(),
      created_at timestamp not null default now()
    );
  `);

  await db.execute(sql`
    create table if not exists digests (
      id uuid primary key default gen_random_uuid(),
      topic_id text not null references topics(id) on delete cascade,
      title text not null,
      content_json jsonb not null,
      pushed_at timestamp,
      status text not null,
      created_at timestamp not null default now()
    );
  `);

  await db.execute(sql`
    create table if not exists feedbacks (
      id uuid primary key default gen_random_uuid(),
      topic_id text not null references topics(id) on delete cascade,
      article_id uuid references articles(id) on delete set null,
      source_id text references sources(id) on delete set null,
      action text not null,
      comment text,
      created_at timestamp not null default now()
    );
  `);

  await db.execute(sql`create index if not exists articles_source_id_idx on articles(source_id);`);
  await db.execute(sql`create index if not exists articles_content_hash_idx on articles(content_hash);`);
}
