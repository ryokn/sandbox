import { questions } from "./questions.mjs";
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const limit = (n) => 10000 - Math.round((4000 * Math.min(n, 19)) / 19);
export const multiplier = (n) => Math.min(3, 1 + Math.floor(n / 5) * 0.5);
export const points = (n, left) =>
  left <= 0 ? 0 : Math.round((100 + (200 * left) / limit(n)) * multiplier(n));
export const rank = (n) =>
  ["承認見習い", "慎重な新人", "差分の探偵", "本番の守護者", "伝説の監査官"][
    [5, 10, 20, 50].filter((x) => n >= x).length
  ];
export const base = "https://ryokn.github.io/sandbox/dont-just-approve/";

export const guardMs = 150;
export const remaining = (left, since, now) =>
  Math.max(0, left - Math.max(0, now - since));

export const nextRank = (n) => [5, 10, 20, 50].find((x) => x > n);
export const fast = (n, left) => left >= limit(n) * 0.75;
export function deck() {
  const groups = ["易", "中", "難"].map((d) =>
    shuffle(questions.filter((q) => q.difficulty === d)),
  );
  const stages = [
    [5, 0, 0],
    [13, 6, 0],
    [5, 15, 8],
    [1, 11, 16],
  ];
  while (true) {
    groups.forEach(shuffle);
    const pools = groups.map((a) => [...a]);
    const batches = stages.map((sizes) =>
      pools.flatMap((pool, i) => pool.splice(0, sizes[i])),
    );
    if (
      batches.every(
        (b) =>
          Math.abs(b.filter((q) => q.safe).length - b.length / 2) <=
          (b.length === 5 ? 0.5 : 2),
      )
    )
      return batches.flatMap(shuffle);
  }
}

export const sharePath = (n) => "s/v4/" + Math.min(n, 50) + "/";
export function post(n, total) {
  const text = `その承認、大丈夫？ ${n}問正解！ ${total} pt 【${rank(n)}】 #DontJustApprove`;
  const url = base + sharePath(n);
  return {
    text,
    url,
    intent: "https://x.com/intent/post?" + new URLSearchParams({ text, url }),
  };
}
