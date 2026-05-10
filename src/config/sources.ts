// src/config/sources.ts

export type SourceType =
    | "official_blog"
    | "newsletter"
    | "media"
    | "community"
    | "docs"
    | "rss";

export type Source = {
    id: string;
    topicId: string;
    name: string;
    url: string;
    feedUrl?: string;
    type: SourceType;
    language: "zh" | "en";
    reason: string;
    qualityScore: number;
    noiseScore: number;
    enabled: boolean;
};

export const sources: Source[] = [
    {
        id: "figma-blog",
        topicId: "product-design",
        name: "Figma Blog",
        url: "https://www.figma.com/blog/",
        feedUrl: "https://www.figma.com/blog/feed/atom.xml",
        type: "official_blog",
        language: "en",
        reason: "设计工具、协作流程、产品设计趋势，和产品设计主题高度相关。",
        qualityScore: 9,
        noiseScore: 2,
        enabled: true,
    },
    {
        id: "linear-blog",
        topicId: "product-design",
        name: "Linear Blog",
        url: "https://linear.app/blog",
        type: "official_blog",
        language: "en",
        reason: "产品体验、软件设计、团队协作、工程化产品思维都比较强。",
        qualityScore: 8.5,
        noiseScore: 2,
        enabled: true,
    },
    {
        id: "nn-group",
        topicId: "product-design",
        name: "Nielsen Norman Group",
        url: "https://www.nngroup.com/articles/",
        feedUrl: "https://www.nngroup.com/feed/rss/",
        type: "media",
        language: "en",
        reason: "经典 UX 研究和可用性文章，适合补设计基本功。",
        qualityScore: 9,
        noiseScore: 1.5,
        enabled: true,
    },
    {
        id: "smashing-magazine-ux",
        topicId: "product-design",
        name: "Smashing Magazine UX",
        url: "https://www.smashingmagazine.com/category/ux/",
        feedUrl: "https://www.smashingmagazine.com/feed/",
        type: "media",
        language: "en",
        reason: "覆盖 UX、前端实现、设计系统和交互细节。",
        qualityScore: 8,
        noiseScore: 3,
        enabled: true,
    },
    {
        id: "intercom-blog",
        topicId: "product-design",
        name: "Intercom Blog",
        url: "https://www.intercom.com/blog/",
        feedUrl: "https://www.intercom.com/blog/feed/",
        type: "official_blog",
        language: "en",
        reason: "产品、增长、客服体验和 AI 产品化内容较多。",
        qualityScore: 8,
        noiseScore: 3,
        enabled: true,
    },
    {
        id: "vercel-blog",
        topicId: "product-design",
        name: "Vercel Blog",
        url: "https://vercel.com/blog",
        feedUrl: "https://vercel.com/atom",
        type: "official_blog",
        language: "en",
        reason: "前端产品、开发者体验、AI 应用和 Web 体验相关。",
        qualityScore: 8,
        noiseScore: 3,
        enabled: true,
    },
    {
        id: "framer-blog",
        topicId: "product-design",
        name: "Framer Blog",
        url: "https://www.framer.com/blog/",
        type: "official_blog",
        language: "en",
        reason: "视觉设计、网站设计、动效和 no-code 产品表达相关。",
        qualityScore: 7.5,
        noiseScore: 3,
        enabled: true,
    },
    {
        id: "motion-dev",
        topicId: "product-design",
        name: "Motion.dev",
        url: "https://motion.dev/blog",
        type: "docs",
        language: "en",
        reason: "动效实现、前端交互、React 动画，对你的设计实现能力有帮助。",
        qualityScore: 8,
        noiseScore: 2,
        enabled: true,
    },
];
