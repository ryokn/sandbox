import { rank, post } from "./core.mjs";
const button = document.getElementById("imageShare");
const save = document.getElementById("save");
const message = document.getElementById("message");
let generation = 0;

function scoreImage(n, total) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 1200, 630);
  ctx.strokeStyle = "#888";
  ctx.lineWidth = 2;
  ctx.strokeRect(43, 43, 1114, 544);
  function line(text, size, y, color) {
    ctx.font = "bold " + size + "px monospace";
    ctx.fillStyle = color;
    ctx.fillText(text, 102, y, 996);
  }
  line("❯ DON'T JUST APPROVE", 40, 145, "#bbb");
  line(n + "問正解", 86, 305, "#fff");
  line(rank(n) + " ｜ " + total + " pt", 52, 415, "#83efbc");
  line("非公式ファン作品", 23, 520, "#bbb");
  return canvas;
}

export function prepareShare(n, total) {
  const current = ++generation;
  const { intent, text, url } = post(n, total);
  document.getElementById("share").href = intent;
  button.hidden = save.hidden = true;
  button.onclick = null;
  message.textContent = "";
  if (save.href.startsWith("blob:")) URL.revokeObjectURL(save.href);
  // Finish encoding before the gesture so Safari can share synchronously.
  const canvas = scoreImage(n, total);
  canvas.toBlob((blob) => {
    if (current !== generation) return;
    save.href = blob ? URL.createObjectURL(blob) : canvas.toDataURL();
    save.hidden = false;
    if (!blob) return;
    const canCopy = window.ClipboardItem && navigator.clipboard?.write;
    const touch = matchMedia("(hover: none) and (pointer: coarse)").matches;
    let data;
    try {
      const files = [new File([blob], "score.png", { type: "image/png" })];
      if ((touch || !canCopy) && navigator.share && navigator.canShare?.({ files }))
        data = { files, text: text + " " + url };
    } catch {}
    if (!data && !canCopy) return;
    button.hidden = false;
    button.disabled = false;
    button.textContent = data
      ? "❯ 画像付きで共有"
      : "❯ 画像をコピーして X を開く";
    button.onclick = async () => {
      button.disabled = true;
      message.textContent = "";
      let popup;
      try {
        if (data) {
          await navigator.share(data);
        } else {
          // Reserve the tab during activation, but navigate only after copying.
          const item = new ClipboardItem({ "image/png": blob });
          const writing = navigator.clipboard.write([item]);
          popup = window.open("about:blank", "_blank");
          if (popup) popup.opener = null;
          await writing;
          if (current !== generation) {
            popup?.close();
            return;
          }
          message.textContent = popup
            ? "投稿画面で貼り付けてください。"
            : "「X で共有」を開き、投稿画面で貼り付けてください。";
          if (popup) popup.location.replace(intent);
        }
      } catch (error) {
        popup?.close();
        if (current === generation && !(data && error.name === "AbortError"))
          message.textContent = "画像を保存して投稿に添付してください。";
      } finally {
        if (current === generation) button.disabled = false;
      }
    };
  }, "image/png");
}
