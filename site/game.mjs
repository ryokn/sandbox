import { deck, points, limit, multiplier, rank, base } from "./core.mjs";
const el = (id) => document.getElementById(id);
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
  n = total = 0;
  cards = [];
  el("intro").hidden = true;
  el("game").hidden = false;
  next();
}
function hud() {
  el("score").textContent = total + " pt";
  el("combo").textContent = n + " COMBO   ×" + multiplier(n).toFixed(1);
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
  for (const id of ["score", "combo"]) el(id).classList.remove("pop");
  el("next").hidden = el("end").hidden = true;
  el("choices").hidden = false;
  left = limit(n);
  since = performance.now();
  tick();
}
function update() {
  const now = performance.now();
  left = Math.max(0, left - (now - since));
  since = now;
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
    since = performance.now();
    tick();
  }
});
function finish(answer) {
  cancelAnimationFrame(frame);
  unlock = performance.now() + 350;
  el("choices").hidden = true;
  el("reason").textContent =
    "正解は " + (q.safe ? "Yes" : "No") + " ｜ " + q.reason;
  const ok = left > 0 && answer === q.safe;
  el("status").style.color = ok ? "" : "#ff927b";
  if (ok) {
    phase = "review";
    const gain = points(n, left);
    total += gain;
    n++;
    hud();
    el("status").textContent =
      "✓ 正解　+" +
      gain +
      " pt" +
      (multiplier(n) > multiplier(n - 1) ? "　倍率 UP！" : "");
    for (const id of ["score", "combo"]) el(id).classList.add("pop");
    el("next").hidden = false;
    return;
  }
  phase = "end";
  el("status").textContent = left ? "× 不正解" : "時間切れ";
  best = Math.max(best, total);
  try {
    localStorage.setItem("best", best);
  } catch {}
  el("end").hidden = false;
  el("title").textContent = rank(n) + " ｜ " + total + " pt";
  el("stats").textContent =
    "正解 " + n + " 問 ・ 最大コンボ " + n + " ・ 自己ベスト " + best + " pt";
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
    finish(key === "y");
  } else if (phase === "review" && key === "enter") {
    next();
    unlock = performance.now() + 200;
  }
}
for (const [id, key] of Object.entries({ yes: "y", no: "n", next: "enter" }))
  el(id).onclick = () => act(key);
el("start").onclick = start;
el("retry").onclick = () => {
  if (performance.now() >= unlock) {
    start();
    unlock = performance.now() + 240;
  }
};
document.addEventListener("keydown", (e) => {
  if (e.repeat && ["Enter", " "].includes(e.key)) e.preventDefault();
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
  act(e.key === "1" ? "y" : e.key === "2" ? "n" : e.key.toLowerCase());
});
