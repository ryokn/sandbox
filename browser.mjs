import { chromium } from "playwright-core";
import { questions } from "./site/questions.mjs";
import { base } from "./site/core.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
await Promise.all(
  [375, 1280].map(async (width) => {
    const p = await browser.newPage({ viewport: { width, height: 812 } });
    await p.route(base + "**", (route) => {
      const name = route.request().url().slice(base.length) || "index.html";
      return name === "favicon.ico"
        ? route.abort()
        : route.fulfill({
            path: "site/" + name,
            contentType: name.endsWith("mjs") ? "text/javascript" : undefined,
          });
    });
    await p.goto(base);
    const shot = async (label) => {
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.screenshot({
        path: "/tmp/ryo69-" + width + "-" + label + ".png",
        fullPage: true,
      });
    };
    await p.click("#start");
    // Measure every prompt in the rendered terminal, then restore the live round.
    await p.evaluate((rows) => {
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
        if (document.querySelector("#no").getBoundingClientRect().bottom > innerHeight)
          throw Error(q.scene);
      }
    }, [...questions].sort((a,b) =>
      (a.command.length + a.scene.length) - (b.command.length + b.scene.length)));
    await shot("longest");
    await p.reload();
    await p.click("#start");
    await shot("play");
    for (const correct of [true, false]) {
      const cmd = (await p.textContent("#cmd")).slice(2);
      const yes = questions.find((x) => x.command === cmd).safe === correct;
      if (width === 375) await p.click(yes ? "#yes" : "#no");
      else await p.keyboard.press(yes ? "y" : "n");
      if (correct) {
        await p.waitForTimeout(420);
        if (width === 375) await p.click("#next");
        else await p.keyboard.press("Enter");
        await p.waitForTimeout(300);
      }
    }
    await p.waitForSelector("#end");
    await shot("wrong");
    const url = new URL(await p.getAttribute("#share", "href"));
    assert.equal(url.searchParams.get("url"), base + "share/1.html");
    assert(
      url.searchParams.get("text").includes(await p.textContent("#score")),
    );
    await p.waitForTimeout(400);
    await p.click("#retry");
    await p.waitForSelector("#end", { timeout: 10000 });
    assert.equal(await p.textContent("#status"), "時間切れ");
    await shot("timeout");
    for (const key of ["1", "2"]) {
      await p.reload();
      await p.click("#start");
      const cmd = (await p.textContent("#cmd")).slice(2);
      const safe = questions.find(q => q.command === cmd).safe;
      await p.keyboard.press(key);
      assert.equal(await p.isVisible("#next"), safe === (key === "1"));
      assert.equal(await p.isVisible("#end"), safe !== (key === "1"));
    }
  }),
);
await browser.close();
