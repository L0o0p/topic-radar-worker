import "dotenv/config";
import { closeDb } from "../db/client.js";
import { generateDigest, printDigest } from "../services/digestService.js";
import { sendDigestToFeishu } from "../services/feishuClient.js";

if (import.meta.url === `file://${process.argv[1]}`) {
  const topicId = process.argv[2] ?? "product-design";

  generateDigest(topicId)
    .then(async (digest) => {
      printDigest(digest);
      const pushed = await sendDigestToFeishu(digest);
      if (pushed) {
        console.log("");
        console.log("已推送到飞书");
      }
    })
    .catch((error) => {
      console.error("生成 digest 失败");
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await closeDb();
      process.exit(process.exitCode ?? 0);
    });
}
