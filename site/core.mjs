import { questions } from "./questions.mjs";
export function deck() {
  const a = [...questions];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const limit = (n) => 8000 - Math.round((3000 * Math.min(n, 19)) / 19);
export const multiplier = (n) => Math.min(3, 1 + Math.floor(n / 5) * 0.5);
export const points = (n, left) =>
  left <= 0 ? 0 : Math.round((100 + (100 * left) / limit(n)) * multiplier(n));
export const rank = (n) =>
  ["承認見習い", "慎重な新人", "差分の探偵", "本番の守護者", "伝説の監査官"][
    [5, 10, 20, 50].filter((x) => n >= x).length
  ];
export const base = "https://ryokn.github.io/dont-just-approve/";

export const guardMs = 150;
export const remaining = (left, since, now) =>
  Math.max(0, left - Math.max(0, now - since));
