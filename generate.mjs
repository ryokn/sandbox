import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { rank, base } from "./site/core.mjs";
mkdirSync("site/share", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (let n = -1; n <= 50; n++) {
  const path = n < 0 ? "top" : "share/" + n;
  const count =
    n < 0 ? "その承認、大丈夫？" : n + "問" + (n === 50 ? "以上" : "") + "正解";
  const label = n < 0 ? "コマンド承認ゲーム" : rank(n);
  const title = count + " ｜ " + label;
  await page.setContent(
    `<!doctype html><meta charset=utf-8><style>body{background:#000;color:white;margin:42px;border:2px solid #888;padding:58px;height:424px;font:bold 40px monospace;color:#bbb}h1{font:bold 86px monospace;color:white;margin:70px 0 35px}b{color:#83efbc;font:bold 52px monospace}</style>❯ DON'T JUST APPROVE<h1>${count}</h1><b>${label}</b><div style="font-size:23px;margin-top:48px">非公式ファン作品</div>`,
  );
  await page.screenshot({ path: "site/" + path + ".png" });
  if (n >= 0)
    writeFileSync(
      "site/" + path + ".html",
      `<!doctype html>
<html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,"><title>${title}</title>
<meta property="og:title" content="${title}">
<meta property="og:type" content="website">
<meta property="og:url" content="${base + path}.html">
<meta property="og:image" content="${base + path}.png">
<meta property="og:description" content="AI のコマンドを承認する？ あなたも挑戦！">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="../style.css">
<main><img width="100%" src="./${n}.png" alt="${title}"><a href="../">❯ ゲームに挑戦する</a></main></html>\n`,
    );
}
await browser.close();
