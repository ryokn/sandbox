import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync, readFileSync, copyFileSync } from "node:fs";
import { rank, base, sharePath } from "./site/core.mjs";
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
  const dir = n < 0 ? "" : sharePath(n);
  const image = dir + (n < 0 ? "terminal-v4.png" : "score-" + n + ".png");
  mkdirSync("site/" + dir, { recursive: true });
  await page.screenshot({ path: "site/" + image });
  const description = "AI のコマンドを承認する？ あなたも挑戦！";
  function head(url, root) {
    const tags = {
      "og:title": title,
      "og:description": description,
      "og:type": "website",
      "og:url": base + url,
      "og:site_name": "Don't Just Approve",
      "og:image": base + image,
      "og:image:secure_url": base + image,
      "og:image:type": "image/png",
      "og:image:width": "1200",
      "og:image:height": "630",
      "og:image:alt": title,
      "twitter:card": "summary_large_image",
      "twitter:title": title,
      "twitter:description": description,
      "twitter:image": base + image,
      "twitter:image:alt": title,
    };
    return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${n < 0 ? "その承認、大丈夫？ | Don't Just Approve" : title}</title>
${Object.entries(tags)
  .map(
    ([k, v]) =>
      `<meta ${k.startsWith("og:") ? "property" : "name"}="${k}" content="${v}">`,
  )
  .join("\n")}
<link rel="icon" href="data:,">
<link rel="stylesheet" href="${root}style.css">
</head>
<body>
`;
  }
  if (n < 0) {
    const file = "site/index.html";
    const body = readFileSync(file, "utf8").match(
      /  <main>[\s\S]*?<\/script>/,
    )[0];
    writeFileSync(file, head("", "") + body + "\n</body>\n</html>\n");
    continue;
  }
  copyFileSync("site/" + image, "site/" + path + ".png");
  for (const [file, url, root] of [
    [dir + "index.html", dir, "../../../"],
    [path + ".html", path + ".html", "../"],
  ]) {
    writeFileSync(
      "site/" + file,
      head(url, root) +
        `<main><img width="1200" height="630" style="width:100%;height:auto" src="${root + image}" alt="${title}"><a href="${root}">❯ ゲームに挑戦する</a></main>
</body>
</html>
`,
    );
  }
}
await browser.close();
