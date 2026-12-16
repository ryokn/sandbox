import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { questions } from "./site/questions.mjs";
import { base } from "./site/core.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
await Promise.all(
  [
    [1280, 800],
    [390, 664],
    [375, 553],
    [320, 568],
  ].map(async ([width, height]) => {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 500,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.route(base + "**", (route) => {
      const name = route.request().url().slice(base.length) || "index.html";
      assert.notEqual(name, "favicon.ico");
      return route.fulfill({
        path: "site/" + name,
        contentType: name.endsWith("mjs") ? "text/javascript" : undefined,
      });
    });
    const shot = async (label) => {
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.screenshot({
        path: "/tmp/ryo69-v5-" + width + "-" + label + ".png",
        fullPage: true,
      });
    };
    await p.goto(base);
    await shot("intro");
    await p.keyboard.press("Enter");
    await p.evaluate(
      (rows) => {
        const $ = (id) => document.getElementById(id);
        const y = $("no").getBoundingClientRect().top;
        for (const q of rows) {
          $("cmd").textContent = "$ " + q.command;
          $("scene").textContent = q.scene;
          $("context").textContent = q.context;
          for (const id of ["cmd", "scene", "context", "yes", "no", "time"]) {
            const el = $(id),
              box = el.getBoundingClientRect();
            if (
              el.scrollWidth > el.clientWidth ||
              el.scrollHeight > el.clientHeight + 1 ||
              box.bottom > innerHeight ||
              box.top < 0 ||
              $("no").getBoundingClientRect().top !== y
            )
              throw Error(innerWidth + " " + id + " " + q.command);
          }
        }
      },
      [...questions].sort((a, b) => a.command.length - b.command.length),
    );
    await shot("longest");
    await p.reload();
    await p.keyboard.press("Enter");
    await shot("play");
    const safe = async () => {
      const cmd = (await p.textContent("#cmd")).slice(2);
      return questions.find((q) => q.command === cmd).safe;
    };
    for (let i = 1; i <= 6; i++) {
      await p.waitForTimeout(180);
      const yes = await safe();
      if (width < 500) await p.tap(yes ? "#yes" : "#no");
      else await p.keyboard.press(yes ? "1" : "2");
      await p.keyboard.press("y");
      assert.match(
        await p.textContent("#num"),
        new RegExp("^第 " + (i + 1) + " 問"),
      );
      assert(!(await p.isVisible("#end")));
      if (i === 5) {
        assert.match(await p.textContent("#gain"), /FAST.*UP/);
        await shot("up");
      }
    }
    await p.waitForSelector(".urgent", { timeout: 12000 });
    await shot("urgent");
    await p.keyboard.press((await safe()) ? "n" : "y");
    await p.keyboard.press("Enter");
    assert.equal(await p.textContent("#status"), "× 不正解");
    await shot("result");
    assert.equal(
      new URL(await p.getAttribute("#share", "href")).searchParams.get("url"),
      base + "share/6.html",
    );
    await p.focus("summary");
    await p.keyboard.press("Enter");
    await p.waitForSelector("#list article");
    assert.equal(await p.locator("#list article").count(), 7);
    await shot("review");
    await p.keyboard.press("Enter");
    await p.focus("#retry");
    await p.waitForTimeout(430);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.keyboard.press("Enter");
    await p.waitForTimeout(180);
    const key = (await safe()) ? "y" : "n";
    await p.keyboard.down(key);
    await p.waitForTimeout(180);
    await p.keyboard.down(key);
    await p.keyboard.up(key);
    assert.match(await p.textContent("#num"), /第 2 問/);
    assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
    await p.waitForSelector("#end", { timeout: 12000 });
    assert.equal(await p.textContent("#status"), "時間切れ");
    await p.click("#sound");
    await p.reload();
    assert.equal(await p.getAttribute("#sound", "aria-pressed"), "false");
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
