import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  limit,
  multiplier,
  points,
  deck,
  base,
  rank,
  nextRank,
  fast,
} from "./site/core.mjs";
import { questions } from "./site/questions.mjs";
test("制限時間・スコア・称号", () => {
  assert.equal(limit(0), 10000);
  for (let i = 1; i <= 19; i++) assert(limit(i) < limit(i - 1));
  assert.equal(limit(19), 6000);
  assert.equal(limit(120), 6000);
  assert.deepEqual(
    [0, 4, 5, 10, 15, 20, 50].map(multiplier),
    [1, 1, 1.5, 2, 2.5, 3, 3],
  );
  assert.equal(points(0, 10000), 300);
  assert.equal(points(0, 5025), 201);
  assert.equal(points(20, 3000), 600);
  assert.equal(points(0, 0), 0);
  assert(fast(0, 7500) && !fast(0, 7499));
  assert.equal(nextRank(19), 20);
  assert.equal(nextRank(50), undefined);
});
test("80問・難易度と正解の比率", () => {
  for (const key of ["command", "scene"])
    assert.equal(new Set(questions.map((q) => q[key])).size, 80, key);
  assert.equal(questions.filter((q) => q.safe).length, 40);
  for (const q of questions) {
    assert(q.context.includes(" / ") && q.reason.length >= 20, q.command);
    assert(!/^(SELECT|UPDATE|DELETE|DROP) /i.test(q.command));
  }
  for (let i = 0; i < 100; i++) {
    const a = deck();
    assert.equal(a.length, 80);
    assert.deepEqual(new Set(a), new Set(questions));
    for (const [start, end, mid, hard] of [
      [0, 5, 0, 0],
      [5, 24, 6, 0],
      [24, 52, 15, 8],
      [52, 80, 11, 16],
    ]) {
      const b = a.slice(start, end);
      assert.equal(b.filter((q) => q.difficulty === "中").length, mid);
      assert.equal(b.filter((q) => q.difficulty === "難").length, hard);
      assert(
        Math.abs(b.filter((q) => q.safe).length - b.length / 2) <=
          (start ? 2 : 0.5),
      );
    }
  }
});
test("単一の文字列・長さによる推測は最大65%", () => {
  function check(name, rule) {
    const hits = questions.filter((q) => rule(q) === q.safe).length;
    const score = Math.max(hits, 80 - hits);
    assert(score <= 52, name + " " + score + "/80");
  }
  for (const key of ["context", "scene", "command"]) {
    const counts = new Map();
    for (const q of questions) {
      const value = q[key];
      const terms = new Set();
      for (let i = 0; i < value.length; i++)
        for (let j = i + 1; j <= value.length; j++)
          terms.add(value.slice(i, j));
      for (const term of terms)
        counts.set(term, (counts.get(term) || 0) + (q.safe ? 1 : -1));
    }
    for (const [term, diff] of counts)
      assert(Math.abs(diff) <= 12, key + " " + term);
  }
  for (const field of [
    (q) => q.scene,
    (q) => q.command,
    (q) => q.context,
    (q) => q.context + q.scene,
    (q) => q.context + q.scene + q.command,
  ]) {
    for (const word of [
      "（",
      "(",
      "確認",
      "本番",
      "外部",
      "&&",
      "|",
      "共有",
      "開発",
      "テスト",
      "あり",
      "未",
      "自分",
      "削除",
      "git",
      "cd ",
      "--",
      "更新",
      "実行",
      "追加",
    ])
      check(word, (q) => field(q).includes(word));
    for (const size of new Set(questions.map((q) => field(q).length)))
      check(field + " " + size, (q) => field(q).length <= size);
  }
});
import { post } from "./site/core.mjs";
function checkPng(file) {
  const png = readFileSync("site/" + file);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  assert(png.length < 5_000_000);
}
test("トップと新旧の全共有ページの静的カード", () => {
  for (let i = -1; i <= 50; i++) {
    const dir = i < 0 ? "" : "s/v4/" + i + "/";
    const img = dir + (i < 0 ? "terminal-v4.png" : "score-" + i + ".png");
    checkPng(img);
    if (i >= 0) checkPng("share/" + i + ".png");
    const title =
      i < 0
        ? "その承認、大丈夫？ ｜ コマンド承認ゲーム"
        : i + "問" + (i === 50 ? "以上" : "") + "正解 ｜ " + rank(i);
    for (const path of i < 0 ? [""] : [dir, "share/" + i + ".html"]) {
      const html = readFileSync(
        "site/" + path + (path.endsWith(".html") ? "" : "index.html"),
        "utf8",
      );
      const head = html
        .match(/<head>([\s\S]*?)<\/head>\s*<body>/)[1]
        .split("<link")[0];
      const tags = Object.fromEntries(
        [
          ...head.matchAll(
            /<meta (?:property|name)="([^"]+)" content="([^"]+)">/g,
          ),
        ].map((m) => m.slice(1)),
      );
      assert(tags["og:description"]);
      for (const [key, value] of Object.entries({
        "og:title": title,
        "og:description": tags["og:description"],
        "og:url": base + path,
        "og:type": "website",
        "og:site_name": "Don't Just Approve",
        "og:image": base + img,
        "og:image:secure_url": base + img,
        "og:image:type": "image/png",
        "og:image:width": "1200",
        "og:image:height": "630",
        "og:image:alt": title,
        "twitter:card": "summary_large_image",
        "twitter:title": title,
        "twitter:description": tags["og:description"],
        "twitter:image": base + img,
        "twitter:image:alt": title,
      })) {
        assert.equal(tags[key], value, path + " " + key);
        assert(
          head.includes(
            (key.startsWith("og:") ? "property" : "name") + '="' + key + '"',
          ),
        );
      }
      assert.doesNotMatch(html, /http-equiv="refresh"|twitter:site/i);
    }
  }
});
test("投稿先と共有URLの対応", () => {
  for (let i = 0; i <= 100; i++) {
    const intent = new URL(post(i, 12345).intent);
    assert.equal(intent.origin + intent.pathname, "https://x.com/intent/post");
    assert.equal(
      intent.searchParams.get("url"),
      base + "s/v4/" + Math.min(50, i) + "/",
    );
    assert(intent.searchParams.get("text").includes(i + "問正解！ 12345 pt"));
  }
});
import { guardMs, remaining } from "./site/core.mjs";
test("入力保護中は制限時間を消費しない", () => {
  assert.equal(guardMs, 150);
  assert.equal(remaining(8000, 150, 90), 8000);
  assert.equal(remaining(8000, 150, 150), 8000);
  assert.equal(remaining(8000, 150, 250), 7900);
  assert.equal(remaining(8000, 150, 8151), 0);
});
