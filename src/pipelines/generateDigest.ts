import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { closeDb } from "../db/client.js";
import {
  type GenerateDigestDebugInfo,
  generateDigest,
  printDigest,
} from "../services/digestService.js";
import { sendDigestToFeishu } from "../services/feishuClient.js";
import { colors } from "../utils/colors.js";

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));

  generateDigest(args.topicId, {
    onDebug: async (debugInfo) => {
      if (args.debug) {
        printDebugSummary(debugInfo);
      }

      if (args.debugDir) {
        await writeDebugFiles(args.debugDir, debugInfo);
      }
    },
  })
    .then(async (digest) => {
      printDigest(digest);
      const pushed = await sendDigestToFeishu(digest);
      if (pushed) {
        console.log("");
        console.log(colors.green("已推送到飞书"));
      }
    })
    .catch((error) => {
      console.error(colors.red("生成 digest 失败"));
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await closeDb();
      process.exit(process.exitCode ?? 0);
    });
}

type CliArgs = {
  topicId: string;
  debug: boolean;
  debugDir?: string;
};

function parseArgs(args: string[]): CliArgs {
  let topicId = "product-design";
  let debug = false;
  let debugDir: string | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--debug") {
      debug = true;
      continue;
    }

    if (arg === "--debug-dir") {
      debugDir = args[index + 1];
      debug = true;
      index += 1;
      continue;
    }

    if (arg.startsWith("--debug-dir=")) {
      debugDir = arg.slice("--debug-dir=".length);
      debug = true;
      continue;
    }

    if (!arg.startsWith("--")) {
      topicId = arg;
    }
  }

  return { topicId, debug, debugDir };
}

function printDebugSummary(debugInfo: GenerateDigestDebugInfo): void {
  console.log("");
  console.log(colors.cyan(colors.bold("[debug] digest input")));
  console.log(`${colors.blue("DB 候选文章")}：${debugInfo.dbArticles.length} 篇`);
  console.log(`${colors.blue("发给 Dify")}：${debugInfo.workflowPayload.items.length} 篇`);
  console.log(`${colors.blue("payload 字符数")}：${debugInfo.payloadText.length}`);
  console.log("");

  debugInfo.workflowPayload.items.forEach((article, index) => {
    console.log(colors.cyan(`[debug] ${index + 1}. ${article.title}`));
    console.log(`${colors.dim("来源")}：${article.source}`);
    console.log(`${colors.dim("链接")}：${article.url}`);
    console.log(`${colors.dim("摘要")}：${article.summary}`);
  });

  console.log("");
  console.log(colors.cyan(colors.bold("[debug] Dify outputs.result")));
  console.log(String(debugInfo.difyResult.outputs.result ?? ""));
}

async function writeDebugFiles(debugDir: string, debugInfo: GenerateDigestDebugInfo): Promise<void> {
  await mkdir(debugDir, { recursive: true });

  await writeJson(path.join(debugDir, "articles.json"), debugInfo.dbArticles);
  await writeJson(path.join(debugDir, "dify-payload.json"), JSON.parse(debugInfo.payloadText));
  await writeJson(path.join(debugDir, "dify-response.json"), {
    parsedResponse: debugInfo.difyResult.parsedResponse,
    rawResponseText: debugInfo.difyResult.rawResponseText,
  });
  await writeJson(path.join(debugDir, "digest.json"), debugInfo.digest);

  console.log("");
  console.log(colors.green(`debug 文件已写入：${debugDir}`));
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}
