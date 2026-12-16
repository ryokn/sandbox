import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { questions } from "./site/questions.mjs";
import { base } from "./site/core.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
await Promise.all(
  [375, 1280].map(async (width) => {
    const p = await browser.newPage({
      hasTouch: width === 375,
      viewport: { width, height: 812 },
    });
    await p.route(base + "**", (route) => {
      const name = route.request().url().slice(base.length) || "index.html";
      return name === "favicon.ico"
        ? route.abort()
        : route.fulfill({
            path: "site/" + name,
            contentType: name.endsWith("mjs") ? "text/javascript" : undefined,
          });
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(base);
    const shot = async (label) => {
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.screenshot({
        path: "/tmp/ryo69-v4-" + width + "-" + label + ".png",
        fullPage: true,
      });
    };
    await p.click("#start");
    // Measure every prompt in the rendered terminal, then restore the live round.
    await p.evaluate(
      (rows) => {
        const cmd = document.querySelector("#cmd");
        const scene = document.querySelector("#scene");
        const kind = document.querySelector("#kind");
        for (const q of rows) {
          const sql = q.command.endsWith(";");
          kind.textContent = sql ? "SQL command" : "Bash command";
          cmd.textContent = (sql ? "> " : "$ ") + q.command;
          scene.textContent = q.scene;
          for (const el of [cmd, scene, document.documentElement]) {
            if (el.scrollWidth > el.clientWidth) throw Error(q.command);
          }
          if (
            document.querySelector("#no").getBoundingClientRect().bottom >
            innerHeight
          )
            throw Error(q.scene);
        }
      },
      [...questions].sort(
        (a, b) =>
          a.command.length +
          a.scene.length -
          (b.command.length + b.scene.length),
      ),
    );
    await shot("longest");
    await p.reload();
    await p.click("#start");
    await p.waitForTimeout(160);
    await shot("play");
    const safe = async () => {
      const cmd = (await p.textContent("#cmd")).slice(2);
      return questions.find((q) => q.command === cmd).safe;
    };
    for (let i = 1; i <= 22; i++) {
      const yes = await safe();
      const key = yes ? "y" : "n";
      if (width === 375) await p.tap(yes ? "#yes" : "#no");
      else await p.keyboard.press(i % 2 ? key : yes ? "1" : "2");
      await p.keyboard.press(key);
      assert.equal(await p.textContent("#num"), "第 " + (i + 1) + " 問");
      assert.equal(await p.textContent("#reason"), "");
      assert.equal(await p.isVisible("#end"), false);
      assert((await p.locator("#sparks i").count()) <= 32);
      if ([1, 5, 10, 15, 20].includes(i)) {
        await p.waitForTimeout(220);
        await shot(i === 1 ? "correct" : i === 15 ? "level" : "combo" + i);
      }
      await p.waitForTimeout(175);
    }
    await p.waitForSelector(".urgent");
    await p.waitForTimeout(450);
    await shot("urgent");
    assert.equal(await p.locator("#sparks i").count(), 0);
    await p.keyboard.press((await safe()) ? "n" : "y");
    await p.waitForTimeout(80);
    await shot("wrong");
    assert.match(await p.textContent("#reason"), /正解は/);
    assert.match(await p.textContent("#record"), /自己ベスト/);
    const url = new URL(await p.getAttribute("#share", "href"));
    assert.equal(url.searchParams.get("url"), base + "share/22.html");
    assert(
      url.searchParams.get("text").includes(await p.textContent("#score")),
    );
    await p.waitForTimeout(730);
    await shot("result");
    assert.equal(await p.textContent("#result"), await p.textContent("#score"));
    await p.click("#sound");
    await p.reload();
    assert.equal(await p.getAttribute("#sound", "aria-pressed"), "false");
    await p.click("#sound");
    assert.equal(await p.getAttribute("#sound", "aria-pressed"), "true");
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.click("#start");
    await p.waitForTimeout(160);
    const held = (await safe()) ? "y" : "n";
    await p.keyboard.down(held);
    await p.waitForTimeout(190);
    await p.keyboard.down(held);
    await p.keyboard.up(held);
    assert.equal(await p.textContent("#num"), "第 2 問");
    await p.waitForSelector(".urgent", { timeout: 9000 });
    assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
    await p.waitForSelector("#end", { timeout: 3500 });
    assert.equal(await p.textContent("#status"), "時間切れ");
    assert.match(await p.textContent("#reason"), /正解は/);
    await shot("timeout");
    assert.deepEqual(errors, []);
    if (width === 375) await checkAudio(p);
  }),
);
await browser.close();

async function checkAudio(page) {
  const pcm = await page.evaluate(async () => {
    const { synth } = await import("./audio.mjs");
    return Object.fromEntries(
      ["yes", "no", "level", "correct", "warn", "over", "record"].map(
        (name) => {
          const ctx = new OfflineAudioContext(1, 31200, 48000);
          return [name, Array.from(synth(ctx, name).getChannelData(0))];
        },
      ),
    );
  });
  for (const [name, samples] of Object.entries(pcm)) {
    const peak = Math.max(...samples.map(Math.abs));
    console.log(name, peak);
    if (name === "yes") assert(peak > 0.79 && peak < 0.85);
    assert(peak > 0.01 && peak < 1);
  }
  const wav = Buffer.alloc(44 + 2 * pcm.yes.length);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(48000, 24);
  wav.writeUInt32LE(96000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  pcm.yes.forEach((v, i) =>
    wav.writeInt16LE(Math.round(v * 32767), 44 + 2 * i),
  );
  writeFileSync("/tmp/ryo69-enter.wav", wav);
}
