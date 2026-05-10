import { createHmac } from "node:crypto";
import type { Digest } from "./digestService.js";

type FeishuResponse = {
  code?: number;
  msg?: string;
  StatusCode?: number;
  StatusMessage?: string;
};

export async function sendDigestToFeishu(digest: Digest): Promise<boolean> {
  const webhookUrl = process.env.FEISHU_WEBHOOK_URL;

  if (!webhookUrl) {
    return false;
  }

  const body = buildFeishuTextMessage(formatDigestForFeishu(digest));
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const responseText = await response.text();

  if (!response.ok) {
    throw new Error(`Feishu webhook request failed: ${response.status} ${response.statusText}\n${responseText}`);
  }

  const result = JSON.parse(responseText) as FeishuResponse;
  const successCode = result.code ?? result.StatusCode;

  if (successCode !== 0) {
    throw new Error(`Feishu webhook returned an error: ${responseText}`);
  }

  return true;
}

function buildFeishuTextMessage(text: string) {
  const secret = process.env.FEISHU_WEBHOOK_SECRET;

  if (!secret) {
    return {
      msg_type: "text",
      content: { text },
    };
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();

  return {
    timestamp,
    sign: createFeishuSign(timestamp, secret),
    msg_type: "text",
    content: { text },
  };
}

function createFeishuSign(timestamp: string, secret: string): string {
  const stringToSign = `${timestamp}\n${secret}`;
  return createHmac("sha256", stringToSign).update("").digest("base64");
}

export function formatDigestForFeishu(digest: Digest): string {
  const items = digest.items
    .map(
      (item, index) => `${index + 1}. ${item.title}
来源：${item.source}
摘要：${item.summary}
为什么值得看：${item.why_it_matters}
建议动作：${item.action}
压力指数：${item.pressure_score}/5
链接：${item.url}`,
    )
    .join("\n\n");

  return `${digest.title}

${items}

今日备注：
${digest.today_note}`;
}
