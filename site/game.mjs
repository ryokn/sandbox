import { setupSound, prime, play } from "./audio.mjs";
import {
  guardMs,
  remaining,
  deck,
  points,
  limit,
  multiplier,
  rank,
  nextRank,
  base,
  fast,
} from "./core.mjs";
const el = (id) => document.getElementById(id);
setupSound(el("sound"));
let phase = "intro",
  n,
  total,
  cards,
  q,
  left,
  since,
  frame,
  warning,
  history,
  notice;
let best = 0,
  unlock = 0;
const bestKey = "best-v5";
try {
  best = Number(localStorage.getItem(bestKey)) || 0;
} catch {}
function start() {
  prime();
  n = total = 0;
  cards = [];
  history = [];
  el("list").replaceChildren();
  el("review").open = false;
  el("intro").hidden = el("end").hidden = true;
  el("game").hidden = el("choices").hidden = false;
  el("game").classList.remove("lost");
  el("gain").textContent = "";
  window.scrollTo(0, 0);
  unlock = performance.now() + guardMs;
  next();
}
function next() {
  if (!cards.length) cards = deck();
  q = cards.shift();
  history.push(q);
  phase = "play";
  el("num").textContent = "第 " + (n + 1) + " 問 / " + q.difficulty;
  el("score").textContent = total + " pt";
  el("combo").textContent = n + " COMBO  x" + multiplier(n).toFixed(1);
  for (const key of ["scene", "context"]) el(key).textContent = q[key];
  el("cmd").textContent = "$ " + q.command;
  warning = 3;
  el("game").classList.remove("urgent");
  left = limit(n);
  since = Math.max(unlock, performance.now());
  tick();
}
function update() {
  const now = performance.now();
  left = remaining(left, since, now);
  since = Math.max(now, since);
  if (left > 0 && Math.ceil(left / 1000) < warning) {
    warning = Math.ceil(left / 1000);
    el("game").classList.add("urgent");
    if (!document.hidden) play("warn");
  }
  el("time").textContent = (Math.ceil(left / 100) / 10).toFixed(1) + " s";
  el("bar").style.transform = "scaleX(" + left / limit(n) + ")";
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
const explanation = (item) =>
  "正解は " + (item.safe ? "Yes" : "No") + " ｜ " + item.reason;
el("review").ontoggle = () => {
  if (!el("review").open || el("list").childElementCount) return;
  history.forEach((item, i) => {
    const row = document.createElement("article");
    row.textContent = i + 1 + ". " + item.context + " ｜ " + item.scene;
    const pre = document.createElement("pre");
    pre.textContent = "$ " + item.command;
    row.append(pre, explanation(item));
    el("list").append(row);
  });
};
function finish(answer) {
  cancelAnimationFrame(frame);
  clearTimeout(notice);
  const now = performance.now();
  if (left && answer === q.safe) {
    unlock = now + guardMs;
    const gain = points(n, left),
      quick = fast(n, left);
    total += gain;
    n++;
    const level = multiplier(n) > multiplier(n - 1);
    next();
    el("gain").textContent =
      "✓ +" +
      gain +
      (quick ? " FAST" : "") +
      (level ? "  x" + multiplier(n).toFixed(1) + " UP" : "");
    notice = setTimeout(() => (el("gain").textContent = ""), 900);
    play(level ? "level" : "correct", 0.115);
    return;
  }
  phase = "end";
  unlock = now + 420;
  el("game").classList.remove("urgent");
  el("game").classList.add("lost");
  el("choices").hidden = true;
  el("end").hidden = false;
  el("reason").textContent = explanation(q);
  el("status").textContent = left ? "× 不正解" : "時間切れ";
  const record = total > best;
  best = Math.max(best, total);
  try {
    localStorage.setItem(bestKey, best);
  } catch {}
  play("over", 0.12);
  if (record) play("record", 0.37);
  el("title").textContent = rank(n) + " ｜ " + n + "問正解 ｜ " + total + " pt";
  el("stats").textContent =
    "自己ベスト " +
    best +
    " pt" +
    (record ? " 更新！" : "") +
    " ｜ " +
    (nextRank(n)
      ? "次の称号まであと" + (nextRank(n) - n) + "問"
      : "最高称号獲得！");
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
  if (phase !== "play" && key === "enter") return start();
  if (phase !== "play" || !["y", "n"].includes(key)) return;
  update();
  if (left) {
    prime();
    play(key === "y" ? "yes" : "no");
  }
  finish(key === "y");
}
for (const [id, key] of Object.entries({ yes: "y", no: "n" })) {
  const button = el(id);
  button.onpointerdown = (e) => {
    if (e.isPrimary && e.button === 0 && e.detail < 2) act(key);
  };
  button.onclick = (e) => {
    if (!e.detail) act(key);
  };
}
el("start").onclick = el("retry").onclick = () => act("enter");
document.addEventListener("keydown", (e) => {
  if (e.repeat && ["Enter", " "].includes(e.key)) e.preventDefault();
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
  if (e.key === "Enter") {
    if (e.target.closest("summary,a,#sound,#choices button")) return;
    e.preventDefault();
  }
  act(e.key === "1" ? "y" : e.key === "2" ? "n" : e.key.toLowerCase());
});
