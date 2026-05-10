// src/config/topics.ts

export const topics = [
    {
        id: "product-design",
        name: "产品设计",
        description: "关注产品设计、AI 产品交互、UX/UI、设计系统、前端实现和微交互。",
        preferredKeywords: [
            "AI 产品设计",
            "交互设计",
            "前端实现",
            "动效",
            "案例分析",
            "设计系统",
        ],
        excludeKeywords: [
            "培训广告",
            "SEO 水文",
            "纯平面设计",
            "空泛趋势文",
            "招聘焦虑",
        ],
        frequency: "daily",
        maxItems: 6,
    },
] as const;