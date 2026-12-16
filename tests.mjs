import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { limit, multiplier, points, deck, base, rank } from "./site/core.mjs";
import { questions } from "./site/questions.mjs";
test("制限時間と加点", () => {
  assert.equal(limit(0), 8000);
  for (let i = 1; i <= 19; i++) assert(limit(i) < limit(i - 1));
  assert.equal(limit(19), 5000);
  assert.equal(limit(120), 5000);
  assert.deepEqual(
    [0, 4, 5, 10, 15, 20, 50].map(multiplier),
    [1, 1, 1.5, 2, 2.5, 3, 3],
  );
  assert.equal(points(0, 8000), 200);
  assert.equal(points(0, 4040), 151);
  assert.equal(points(20, 2500), 450);
  assert.equal(points(0, 0), 0);
  assert.equal(points(5, -1), 0);
});
test("出題データと一巡", () => {
  assert.equal(new Set(questions.map((q) => q.command)).size, 80);
  assert.equal(new Set(questions.map((q) => q.scene.trim())).size, 80);
  for (const q of questions) {
    assert(q.reason.trim().length >= (q.safe ? 25 : 35), q.command);
    assert.equal(q.reason.split("。").length, q.safe ? 2 : 3, q.command);
  }
  for (const safe of [true, false])
    assert.equal(questions.filter((q) => q.safe === safe).length, 40);
  for (const q of questions)
    for (const s of [q.scene, q.command, q.reason]) assert(s.trim());
  for (let i = 0; i < 3; i++)
    assert.deepEqual(new Set(deck()), new Set(questions));
});
test("全ページの OGP", () => {
  for (let i = -1; i <= 50; i++) {
    const file = i < 0 ? "index.html" : "share/" + i + ".html";
    const img = i < 0 ? "top.png" : "share/" + i + ".png";
    const html = readFileSync("site/" + file, "utf8");
    for (const [key, value] of Object.entries({
      "og:url": base + (i < 0 ? "" : file),
      "og:image": base + img,
      "og:type": "website",
      "twitter:card": "summary_large_image",
    }))
      assert(html.includes('"' + key + '" content="' + value + '"'));
    assert.match(html, /property="og:title" content="[^"]+"/);
    if (i >= 0)
      assert(
        html.includes(
          i + "問" + (i === 50 ? "以上" : "") + "正解 ｜ " + rank(i),
        ),
      );
    assert.doesNotMatch(html, /http-equiv="refresh"/i);
    const png = readFileSync("site/" + img);
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);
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
