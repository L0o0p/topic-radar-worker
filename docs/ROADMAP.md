# Topic Radar / 主题信息流助手后续完善文档

## 1. 当前状态

当前已经完成第一阶段的基础准备：

```txt
本机创建 Worker 项目
使用 npm 管理依赖
确定使用 TypeScript
确定使用 PostgreSQL
创建 topic 配置
创建人工 source 配置
Worker 可以读取 sources 并识别可抓取来源
```

当前项目定位是：

> 一个云端运行的主题信息流 Worker，用于围绕指定主题抓取信息源、清洗内容、调用 Dify 生成摘要，并通过 IM 推送低压简报。

当前第一版主题是：

```txt
产品设计
```

当前整体技术路线是：

```txt
本机开发
↓
GitHub 管理代码
↓
阿里云 ECS 部署运行
↓
Worker 定时执行
↓
抓取 RSS / 网页 / 搜索结果
↓
调用 Dify Workflow
↓
保存到 PostgreSQL
↓
推送到 Telegram / 飞书
```

这个方向和之前总结的核心方案一致：**Dify 负责智能判断和摘要，Worker 负责调度、存储、去重、抓取、推送和反馈**。

---

# 2. 项目目标

## 2.1 MVP 目标

第一版不要做成「全网智能情报中枢」。
那种东西听起来很强，做起来很像给自己买了一个精神病院床位。

MVP 目标应该是：

```txt
每天围绕「产品设计」主题，
从一批人工配置的信息源中抓取最新内容，
筛选出 3～6 条值得看的内容，
生成一份低压简报，
并可以推送给自己。
```

## 2.2 一句话目标

> 输入一个主题，系统持续维护它的信息流，并每天推送少量值得看的内容。

## 2.3 第一版价值

第一版重点不是“自动发现全网来源”，而是先验证：

```txt
我是否愿意每天看这份简报？
它是否真的比我自己刷信息流更省力？
AI 摘要是否能降低阅读压力？
这些来源是否有长期价值？
```

---

# 3. 推荐项目结构

当前建议使用如下目录结构：

```txt
topic-radar-worker/
  src/
    config/
      topics.ts
      sources.ts

    db/
      client.ts
      schema.ts
      migrate.ts

    fetchers/
      rssFetcher.ts
      webPageFetcher.ts
      searchFetcher.ts

    pipelines/
      generateDigest.ts
      discoverSources.ts
      syncArticles.ts

    services/
      difyClient.ts
      telegramClient.ts
      articleService.ts
      digestService.ts
      sourceService.ts

    utils/
      hash.ts
      logger.ts
      date.ts

    index.ts

  docs/
    ROADMAP.md

  .env.example
  package.json
  tsconfig.json
  drizzle.config.ts
```

---

# 4. 后续阶段规划

## Phase 1：本地跑通 RSS 抓取

### 目标

让 Worker 可以从 `sources.ts` 中读取所有带 `feedUrl` 的来源，并抓取最新文章。

### 要做的事

安装 RSS 解析库：

```bash
npm install rss-parser
npm install -D @types/rss-parser
```

创建：

```txt
src/fetchers/rssFetcher.ts
```

实现能力：

```txt
输入 feedUrl
↓
抓取 RSS
↓
解析 title / url / publishedAt / summary
↓
返回统一 ArticleInput[]
```

推荐文章结构：

```ts
export type ArticleInput = {
  sourceId: string;
  sourceName: string;
  title: string;
  url: string;
  summary?: string;
  publishedAt?: Date;
  rawContent?: string;
};
```

### 验收标准

运行：

```bash
npm run dev
```

可以看到：

```txt
Figma Blog 抓到 10 条
Linear Blog 抓到 8 条
NNGroup 抓到 12 条
总共抓到 30 条文章
```

---

## Phase 2：接入 PostgreSQL

### 目标

把 topics、sources、articles、digests、feedbacks 存进 PG。

### 为什么用 PG

因为后续你会需要：

```txt
多主题
多来源
文章去重
历史摘要
反馈记录
来源权重调整
Web 管理后台
```

这些都天然适合 PG。SQLite 适合玩具验证，PG 更适合你这个会继续膨胀的东西。毕竟你显然不是那种“只做一个简单脚本就收手”的人，装什么呢。

### 推荐表结构

#### topics

```ts
topics {
  id: text primary key
  name: text
  description: text
  preferred_keywords: jsonb
  exclude_keywords: jsonb
  frequency: text
  max_items: integer
  created_at: timestamp
  updated_at: timestamp
}
```

#### sources

```ts
sources {
  id: text primary key
  topic_id: text
  name: text
  url: text
  feed_url: text
  type: text
  language: text
  reason: text
  quality_score: numeric
  noise_score: numeric
  enabled: boolean
  last_checked_at: timestamp
  created_at: timestamp
  updated_at: timestamp
}
```

#### articles

```ts
articles {
  id: uuid primary key
  source_id: text
  title: text
  url: text unique
  content_hash: text
  summary: text
  raw_content: text
  published_at: timestamp
  fetched_at: timestamp
  created_at: timestamp
}
```

#### digests

```ts
digests {
  id: uuid primary key
  topic_id: text
  title: text
  content_json: jsonb
  pushed_at: timestamp
  status: text
  created_at: timestamp
}
```

#### feedbacks

```ts
feedbacks {
  id: uuid primary key
  topic_id: text
  article_id: uuid
  source_id: text
  action: text
  comment: text
  created_at: timestamp
}
```

### 验收标准

运行：

```bash
npm run sync
```

可以完成：

```txt
读取 sources
抓取 RSS
文章去重
新文章写入 articles 表
重复文章跳过
```

---

## Phase 3：文章去重与基础过滤

### 目标

避免每天给自己推重复内容。

### 去重规则

第一版用这几个就够：

```txt
URL 完全相同 → 认为重复
title + sourceId 相同 → 认为重复
content hash 相同 → 认为重复
```

### 基础过滤规则

过滤掉：

```txt
标题为空
URL 为空
发布时间太旧
命中 excludeKeywords
明显广告内容
重复内容
```

推荐先只抓最近 7 天：

```ts
const RECENT_DAYS = 7;
```

### 验收标准

日志里可以看到：

```txt
抓取文章：42
重复跳过：18
过旧跳过：9
命中排除词跳过：3
新增入库：12
```

---

## Phase 4：接入 Dify 生成简报

### 目标

把候选文章传给 Dify，让 Dify 输出结构化 digest JSON。

### Dify 负责什么

Dify 只负责：

```txt
判断文章是否值得看
给文章排序
生成摘要
解释为什么值得看
生成低压 today_note
输出严格 JSON
```

不要让 Dify 负责：

```txt
抓网页
去重
存数据库
重试
推送
```

Dify 不是万能工具人，虽然它看起来很像。把所有脏活都丢给它，最后画布会变成节点意大利面。

### Workflow 输入

```json
{
  "topic": "产品设计",
  "user_preference": {
    "prefer": [
      "AI 产品设计",
      "交互设计",
      "前端实现",
      "动效",
      "案例分析"
    ],
    "avoid": [
      "招聘焦虑",
      "培训广告",
      "空泛趋势文"
    ],
    "tone": "低压，不鸡血"
  },
  "max_items": 6,
  "items": [
    {
      "title": "文章标题",
      "url": "https://example.com/article",
      "source": "Figma Blog",
      "summary": "RSS 摘要或正文片段",
      "published_at": "2026-05-09"
    }
  ]
}
```

### Workflow 输出

```json
{
  "title": "今日产品设计简报",
  "items": [
    {
      "title": "文章标题",
      "url": "https://example.com/article",
      "source": "Figma Blog",
      "summary": "这篇文章主要讲了什么。",
      "why_it_matters": "为什么它对你有价值。",
      "action": "收藏",
      "pressure_score": 1
    }
  ],
  "today_note": "今天只建议深挖第 1 条，其余当作灵感路过。"
}
```

### 验收标准

运行：

```bash
npm run digest
```

可以：

```txt
读取最近文章
传给 Dify
收到 digest JSON
校验 JSON
保存到 digests 表
控制台打印简报
```

---

## Phase 5：接入 IM 推送

### 推荐优先级

第一版建议：

```txt
Telegram > 飞书 > Email > 微信
```

微信先别碰。
微信自动化这东西一旦认真做，就会让你感受到平台生态的恶意，像被产品经理和风控系统联手按进水里。

### Telegram 推送格式

```txt
今日产品设计简报

1. AI-native UX 正在从聊天框走向代理型流程
来源：Example Design Blog
摘要：文章讨论 agent 产品中，用户从逐步操作转向设定目标并监督结果。
为什么值得看：这和你做观澜、iReptile 这类 AI 产品的交互设计相关。
建议动作：收藏
压力指数：1/5
链接：https://...

今日备注：
今天只建议深挖第 1 条，其余当作灵感路过。
```

### 验收标准

运行：

```bash
npm run digest
```

可以自动把简报推到 Telegram 或飞书。

---

## Phase 6：部署到阿里云 ECS

### 目标

把 Worker 放到云服务器长期运行。

你之前已经有自托管 Next.js 到阿里云 ECS 的经验，并且已有 `/opt/apps/loopshen-top` 这种项目目录实践。 这次 Worker 推荐继续沿用：

```txt
/opt/apps/topic-radar-worker
```

### 部署流程

本机：

```bash
git add .
git commit -m "init topic radar worker"
git push origin main
```

服务器：

```bash
cd /opt/apps
git clone git@github.com:你的用户名/topic-radar-worker.git
cd topic-radar-worker

npm install
npm run build
```

配置 `.env`：

```bash
cp .env.example .env
vim .env
```

`.env` 示例：

```env
DATABASE_URL=postgresql://user:password@127.0.0.1:5432/topic_radar
DIFY_API_KEY=xxx
DIFY_WORKFLOW_URL=xxx
TELEGRAM_BOT_TOKEN=xxx
TELEGRAM_CHAT_ID=xxx
```

### 验收标准

服务器上可以运行：

```bash
npm run digest
```

并成功生成简报。

---

## Phase 7：加 cron 或 systemd timer

### 第一版推荐 cron

先简单点：

```bash
crontab -e
```

添加：

```cron
0 9 * * * cd /opt/apps/topic-radar-worker && /usr/bin/npm run digest >> /var/log/topic-radar-digest.log 2>&1
```

意思是每天早上 9 点跑一次。

### 后续再升级 systemd timer

等逻辑稳定后，再做：

```txt
topic-radar-digest.service
topic-radar-digest.timer
```

### 验收标准

第二天可以自动收到简报。

---

# 5. 不要立刻做的事情

这些先别碰：

```txt
自动发现全网来源
小红书 / B站 / 知乎爬虫
复杂 Web 后台
多用户系统
支付系统
团队版
OpenClaw 联动
向量数据库
复杂 agent 编排
```

不是不能做，是现在做会把项目拖进泥潭。

你现在最重要的不是“功能完整”，而是：

```txt
每天真的收到一份有用的简报
```

只有这个成立，后面才值得继续扩。

---

# 6. 推荐开发顺序

严格按这个顺序来：

```txt
1. sources.ts 人工源配置
2. rssFetcher 抓 RSS
3. PG 表结构
4. 文章入库与去重
5. generateDigest 调 Dify
6. digest 入库
7. 控制台打印简报
8. Telegram / 飞书推送
9. cron 定时执行
10. 每周 source review
11. feedback 反馈闭环
12. source discovery 自动找源
```

不要跳。

尤其不要从第 12 步开始。
从“自动找源”开始做，就像还没学会走路就报名翼装飞行，听起来自由，落地很脆。

---

# 7. 第一版命令设计

`package.json` 里推荐这样：

```json
{
  "scripts": {
    "dev": "tsx src/index.ts",
    "sync": "tsx src/pipelines/syncArticles.ts",
    "digest": "tsx src/pipelines/generateDigest.ts",
    "discover": "tsx src/pipelines/discoverSources.ts",
    "build": "tsc",
    "start": "node dist/index.js"
  }
}
```

含义：

```txt
npm run dev       本地调试
npm run sync      抓取文章并入库
npm run digest    生成今日简报
npm run discover  发现新来源，后面再做
npm run build     编译
npm run start     生产启动
```

---

# 8. 后续产品化方向

等 MVP 跑通后，可以逐步升级：

## 8.1 多主题

例如：

```txt
产品设计
AI Agent
独立开发
前端趋势
心理健康
时政观察
GTO Poker
爬宠护理
```

## 8.2 每周 Source Review

每周输出：

```txt
本周高价值来源
本周噪音来源
建议新增来源
建议降权来源
建议屏蔽来源
```

这一步会让它从“摘要工具”变成“信息源管理工具”。

## 8.3 反馈闭环

用户点击：

```txt
👍 有用
👎 无聊
📌 收藏
🔍 深挖
🚫 屏蔽来源
```

影响：

```txt
source.weight
topic.preferredKeywords
topic.excludeKeywords
digest ranking
```

## 8.4 Web 管理后台

后续可以做一个简单 Web UI：

```txt
查看 sources
启用 / 禁用来源
查看文章历史
查看 digests
调整 topic 偏好
查看反馈统计
```

这时就可以考虑用：

```txt
NestJS + React
```

或者先更轻一点：

```txt
Next.js 单体后台
```

---

# 9. 当前最小下一步

你现在已经做好了 topic 和 source 配置，下一步就是：

## 写 `rssFetcher`

目标：

```txt
从 sources.ts 里找出 feedUrl 存在的来源
逐个抓 RSS
打印抓到的文章标题和链接
```

做到这个就够。

下一步完成后的输出应该类似：

```txt
启用来源：8
可抓 RSS 来源：6

[Figma Blog]
- xxx
- xxx

[Linear Blog]
- xxx
- xxx

总计抓取文章：42
```

这就是下一个小里程碑。

---

# 10. 总结

当前项目应该按这个方向继续：

```txt
先做可靠 Worker
再做数据入库
再接 Dify
再推送 IM
最后才做自动发现和反馈闭环
```

一句话：

> 先把「产品设计」这个主题每天稳定推起来，再谈全网主题雷达。

当前你已经完成的是：

```txt
项目骨架
npm 技术栈
PG 方向
topic 配置
source 配置
本机开发 → GitHub → ECS 部署的基本思路
```
