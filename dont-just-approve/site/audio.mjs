// Render once at the device sample rate. Each key has a contact, case and release.
export function synth(ctx, name) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * 0.65), rate);
  const samples = buffer.getChannelData(0);
  function strike(offset, hz, decay, volume, noise = 0) {
    let smooth = 0;
    const first = Math.round(offset * rate);
    for (let i = first; i < samples.length; i++) {
      const t = (i - first) / rate;
      if (t > decay * 8) break;
      smooth += Math.min(1, (hz * 5) / rate) * (2 * Math.random() - 1 - smooth);
      const tone = Math.sin(2 * Math.PI * hz * t);
      samples[i] +=
        volume *
        Math.min(1, t * 4000) *
        Math.exp(-t / decay) *
        (tone * (1 - noise) + smooth * noise);
    }
  }
  if (name === "yes" || name === "no") {
    const heavy = name === "yes";
    const power = heavy ? 1 : 0.58;
    strike(0, 6700, 0.003, 0.65 * power, 1);
    strike(0.002, 2370, 0.008, 0.29 * power, 0.7);
    strike(heavy ? 0.023 : 0.011, 3400, 0.009, 0.55 * power, 1);
    for (const [hz, gain] of [
      [178, 0.22],
      [319, 0.2],
      [537, 0.15],
      [1211, 0.09],
    ]) {
      strike(
        heavy ? 0.024 : 0.012,
        hz * (heavy ? 1 : 1.42),
        heavy ? 0.049 : 0.016,
        gain * power,
        0.38,
      );
    }
    strike(heavy ? 0.089 : 0.059, 5100, 0.006, 0.34 * power, 1);
    strike(heavy ? 0.091 : 0.061, 1743, 0.01, 0.13 * power, 0.55);
  } else {
    const notes = {
      correct: [1175],
      level: [784, 1175, 1568],
      warn: [343],
      over: [294, 196, 147],
      record: [784, 988, 1175, 1568],
    }[name];
    notes.forEach((hz, i) =>
      strike(
        0.001 + i * 0.067,
        hz,
        name === "correct" ? 0.023 : 0.052,
        name === "correct" ? 0.074 : 0.26,
      ),
    );
  }
  for (let i = 0; i < samples.length; i++)
    samples[i] = 0.86 * Math.tanh(samples[i]);
  if (name === "yes") {
    const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
    const scale = 0.82 / peak;
    for (let i = 0; i < samples.length; i++) samples[i] *= scale;
  }
  return buffer;
}

let ctx,
  output,
  enabled = true;
const cache = new Map();
try {
  enabled = localStorage.getItem("sound") !== "off";
} catch {}
export function prime() {
  if (!enabled) return;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)({
        latencyHint: "interactive",
      });
      output = ctx.createGain();
      output.connect(ctx.destination);
    }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
    for (const key of ["yes", "no"])
      if (!cache.has(key)) cache.set(key, synth(ctx, key));
  } catch {}
}
export function play(name, delay = 0) {
  if (!ctx || !enabled) return;
  try {
    if (!cache.has(name)) cache.set(name, synth(ctx, name));
    const voice = ctx.createBufferSource();
    voice.buffer = cache.get(name);
    voice.connect(output);
    voice.start(ctx.currentTime + delay);
  } catch {}
}
export function setupSound(button) {
  function label() {
    button.textContent = enabled ? "♪ 音 ON" : "♪ 音 OFF";
    button.setAttribute("aria-pressed", String(enabled));
  }
  label();
  button.onclick = () => {
    enabled = !enabled;
    prime();
    if (output) output.gain.value = enabled ? 1 : 0;
    try {
      localStorage.setItem("sound", enabled ? "on" : "off");
    } catch {}
    label();
    play("no");
  };
}
