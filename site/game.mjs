import { setupSound, prime, play } from "./audio.mjs";
import {
  guardMs,
  remaining,
  deck,
  points,
  limit,
  multiplier,
  rank,
  base,
} from "./core.mjs";
const el = (id) => document.getElementById(id);
setupSound(el("sound"));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function animate(id, frames, duration = 260) {
  if (!reduced.matches)
    el(id).animate?.(frames, { duration, easing: "ease-out" });
}
let warning, countStart, previous;
let phase,
  n,
  total,
  cards,
  q,
  left,
  since,
  frame,
  best = 0,
  unlock = 0;
try {
  best = Number(localStorage.getItem("best")) || 0;
} catch {}
function start() {
  prime();
  cancelAnimationFrame(resultFrame);
  el("sparks").replaceChildren();
  n = total = previous = 0;
  countStart = 0;
  el("gain").textContent = "";
  el("game").classList.remove("lost");
  cards = [];
  el("intro").hidden = true;
  el("game").hidden = false;
  next();
}
function hud() {
  el("score").textContent = total + " pt";
  el("streak").textContent = n;
  el("factor").textContent = "×" + multiplier(n).toFixed(1);
  document.body.dataset.tier = Math.min(4, Math.floor(n / 5));
}
function next() {
  if (!cards.length) cards = deck();
  q = cards.pop();
  phase = "play";
  el("num").textContent = "第 " + (n + 1) + " 問";
  hud();
  el("scene").textContent = q.scene;
  const sql = q.command.endsWith(";");
  el("kind").textContent = sql ? "SQL command" : "Bash command";
  el("cmd").textContent = (sql ? "> " : "$ ") + q.command;
  for (const id of ["status", "reason"]) el(id).textContent = "";

  el("end").hidden = true;
  warning = 3;
  el("game").classList.remove("urgent");

  animate(
    "cmd",
    [
      { transform: "translateX(-5px)", opacity: 0.76 },
      { transform: "none", opacity: 1 },
    ],
    135,
  );
  el("choices").hidden = false;
  left = limit(n);
  since = Math.max(unlock, performance.now());
  tick();
}
function update() {
  const now = performance.now();
  left = remaining(left, since, now);
  since = Math.max(now, since);
  if (countStart) {
    const progress = reduced.matches
      ? 1
      : Math.min(1, (now - countStart) / 145);
    el("score").textContent =
      Math.round(previous + (total - previous) * progress) + " pt";
    if (progress === 1) countStart = 0;
  }
  if (left > 0 && Math.ceil(left / 1000) < warning) {
    warning = Math.ceil(left / 1000);
    el("game").classList.add("urgent");
    if (!document.hidden) play("warn");
  }
  el("time").textContent = (Math.ceil(left / 100) / 10).toFixed(1) + " s";
  el("bar").style.transform = "scaleX(" + left / limit(n) + ")";
  el("bar").style.background = left < 2000 ? "#ff927b" : "";
}
function tick() {
  if (document.hidden || phase !== "play") return;
  update();
  if (!left) return finish();
  frame = requestAnimationFrame(tick);
}
document.addEventListener("visibilitychange", () => {
  if (phase !== "play") return;
  cancelAnimationFrame(frame);
  if (document.hidden) {
    update();
    if (!left) finish();
  } else {
    since = Math.max(unlock, performance.now());
    tick();
  }
});
// Keep glyphs in the gutters outside the reading area.
function burst(origin, record = false) {
  if (reduced.matches || !Element.prototype.animate) return;
  const layer = el("sparks");
  const panel = el("panel").getBoundingClientRect();
  const chars = record ? "✦★+✧" : "✓+$_#>";
  const count = record ? 24 : 14;
  while (layer.childElementCount + count > 32) layer.firstChild.remove();
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1;
    const glyph = document.createElement("i");
    glyph.textContent = chars[i % chars.length];
    glyph.style.color = record ? "#ffdb65" : i % 3 ? "var(--accent)" : "#fff";
    glyph.style.left = (side > 0 ? panel.right - 6 : panel.left - 10) + "px";
    glyph.style.top = origin + "px";
    layer.append(glyph);
    const dx =
      side * Math.min(145, panel.left - 9) * (0.4 + Math.random() * 0.6);
    const dy = (Math.floor(i / 2) - count / 4) * (record ? 37 : 30);
    const flight = glyph.animate(
      [
        { opacity: 0, transform: "scale(.4)" },
        { opacity: 1, offset: 0.18 },
        {
          opacity: 1,
          transform: "translate(" + dx + "px," + dy + "px)",
          offset: 0.62,
        },
        {
          opacity: 0,
          transform: "translate(" + dx + "px," + (dy - 36) + "px) scale(.55)",
        },
      ],
      { duration: record ? 1450 : 720, easing: "ease-out" },
    );
    flight.onfinish = flight.oncancel = () => glyph.remove();
  }
}
let resultFrame;
function showResult(record) {
  const start = performance.now();
  function count(now) {
    const t = reduced.matches
      ? 1
      : Math.min(1, Math.max(0, (now - start - 180) / 620));
    el("result").textContent = Math.round(total * (1 - (1 - t) ** 3)) + " pt";
    if (t < 1) resultFrame = requestAnimationFrame(count);
  }
  count(start);
  if (record) burst(el("title").getBoundingClientRect().top, true);
}
function finish(answer) {
  cancelAnimationFrame(frame);
  const now = performance.now();
  if (left && answer === q.safe) {
    unlock = now + guardMs;
    const gain = points(n, left);
    previous = total;
    countStart = now;
    total += gain;
    n++;
    const level = multiplier(n) > multiplier(n - 1);
    const origin = el(answer ? "yes" : "no").getBoundingClientRect();
    next();
    burst(origin.top + origin.height / 2);
    const badge = el("gain");
    badge.textContent = "+" + gain;
    el("boost").textContent = level
      ? "×" + multiplier(n).toFixed(1) + " UP!"
      : "";
    clearTimeout(badge.timer);
    badge.timer = setTimeout(() => {
      badge.textContent = el("boost").textContent = "";
    }, 880);
    animate(
      "gain",
      [
        { transform: "translateY(10px) scale(.6)", opacity: 0 },
        { transform: "scale(1.12)", opacity: 1, offset: 0.21 },
        { transform: "translateY(-2px)", opacity: 1, offset: 0.72 },
        { transform: "translateY(-10px)", opacity: 0 },
      ],
      880,
    );
    animate(
      "streak",
      [
        { transform: "scale(.8)" },
        { transform: "scale(1.27)" },
        { transform: "none" },
      ],
      330,
    );
    if (level) {
      animate(
        "boost",
        [
          { transform: "scale(.5)" },
          { transform: "scale(1.1)", offset: 0.23 },
          { transform: "none", opacity: 1, offset: 0.76 },
          { opacity: 0 },
        ],
        880,
      );
      animate(
        "panel",
        [
          { outline: "2px solid var(--accent)", outlineOffset: "0px" },
          { outline: "4px solid transparent", outlineOffset: "24px" },
        ],
        680,
      );
    }
    play(level ? "level" : "correct", 0.115);
    return;
  }
  phase = "end";
  unlock = now;
  el("boost").textContent = "";
  el("sparks").replaceChildren();
  el("choices").hidden = true;
  el("gain").textContent = "";
  el("reason").textContent =
    "正解は " + (q.safe ? "Yes" : "No") + " ｜ " + q.reason;
  el("game").classList.remove("urgent");
  el("game").classList.add("lost");
  const record = total > best;
  el("record").textContent = record ? "✦ 自己ベスト更新！" : "";
  animate(
    "game",
    [0, -6, 5, -3, 0].map((x) => ({ transform: "translateX(" + x + "px)" })),
    220,
  );
  animate(
    "status",
    [
      { textShadow: "-6px 1px cyan, 5px -2px red", transform: "skewX(14deg)" },
      { textShadow: "3px 0 cyan, -4px 1px red", transform: "skewX(-8deg)" },
      { textShadow: "none", transform: "none" },
    ],
    300,
  );
  animate(
    "title",
    [
      { opacity: 0, transform: "scale(.6)", offset: 0.35 },
      { opacity: 1, transform: "none" },
    ],
    540,
  );
  if (record) {
    animate(
      "record",
      [
        { opacity: 0 },
        { opacity: 1, textShadow: "0 0 18px gold" },
        { opacity: 1 },
      ],
      950,
    );
    play("record", 0.37);
  }
  play("over", 0.12);
  el("status").textContent = left ? "× 不正解" : "時間切れ";
  best = Math.max(best, total);
  try {
    localStorage.setItem("best", best);
  } catch {}
  el("end").hidden = false;
  el("title").textContent = rank(n);
  el("stats").textContent =
    "正解 " + n + " 問 ・ 最大コンボ " + n + " ・ 自己ベスト " + best + " pt";
  showResult(record);
  const params = new URLSearchParams({
    text:
      "その承認、大丈夫？ " +
      n +
      "問正解！ " +
      total +
      " pt 【" +
      rank(n) +
      "】 #DontJustApprove",
    url: base + "share/" + Math.min(50, n) + ".html",
  });
  el("share").href = "https://twitter.com/intent/tweet?" + params;
}
function act(key) {
  if (document.hidden || performance.now() < unlock) return;
  if (phase === "play" && ["y", "n"].includes(key)) {
    update();
    const id = key === "y" ? "yes" : "no";
    if (left) {
      prime();
      play(id);
      animate(
        id,
        [
          { transform: "scale(.97)", backgroundColor: "#485469" },
          { transform: "none" },
        ],
        145,
      );
    }
    finish(key === "y");
  }
}
for (const [id, key] of Object.entries({ yes: "y", no: "n" })) {
  const button = el(id);
  button.onpointerdown = (event) => {
    if (event.isPrimary && event.button === 0 && event.detail < 2) act(key);
  };
  button.onclick = (event) => {
    if (!event.detail) act(key);
  };
}
el("start").onclick = () => {
  unlock = performance.now() + guardMs;
  start();
};
el("retry").onclick = () => {
  if (performance.now() >= unlock) {
    unlock = performance.now() + guardMs;
    start();
  }
};
document.addEventListener("keydown", (e) => {
  if (e.repeat && ["Enter", " "].includes(e.key)) e.preventDefault();
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
  act(e.key === "1" ? "y" : e.key === "2" ? "n" : e.key.toLowerCase());
});
