// Tiny WebAudio synth: no audio files, every sound is two oscillators
// and an envelope. Starts muted until the first click (autoplay rules).

let ctx = null;
let enabled = true;

export function setSound(on) { enabled = on; }
export function soundOn() { return enabled; }

function tone(freq, dur = 0.12, type = "sine", gain = 0.08, slide = 0) {
  if (!enabled) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch { /* sound is decoration; never break the duel for it */ }
}

export const sfx = {
  deal: () => tone(520, 0.07, "triangle", 0.05, 240),
  play: () => tone(660, 0.1, "triangle", 0.07, 220),
  hit: () => tone(160, 0.16, "sawtooth", 0.09, -90),
  shield: () => tone(880, 0.14, "sine", 0.06, 160),
  heal: () => { tone(523, 0.14); setTimeout(() => tone(784, 0.18), 90); },
  denied: () => tone(140, 0.12, "square", 0.05),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.24, "triangle", 0.09), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, "sine", 0.08), i * 170)),
};
