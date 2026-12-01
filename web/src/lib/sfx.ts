// Sound effects synthesized with Web Audio, so there are no audio files to ship.
let ctx: AudioContext | null = null;

/** Never let audio problems (no AudioContext, autoplay block) break the game. */
function play(fn: (a: AudioContext) => void) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    fn(ctx);
  } catch { /* no sound */ }
}

function tone(a: AudioContext, freq: number, start: number, dur: number, type: OscillatorType, vol: number, endFreq?: number) {
  const t = a.currentTime + start, o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur);
}

/** A burst of white noise shaped by `env` (0→1 over the burst) through a sweeping filter. */
function noise(a: AudioContext, start: number, dur: number, type: BiquadFilterType, f0: number, f1: number, vol: number,
  q: number, env: (x: number) => number) {
  const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * env(i / len);
  const t = a.currentTime + start, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

export const sfx = {
  /** Meteor blown up: a short burst of filtered noise. */
  explode: () => play((a) => {
    const len = Math.floor(a.sampleRate * 0.4), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf;
    f.type = "lowpass";
    f.frequency.setValueAtTime(1800, a.currentTime);
    f.frequency.exponentialRampToValueAtTime(150, a.currentTime + 0.4);
    g.gain.value = 0.6;
    src.connect(f).connect(g).connect(a.destination);
    src.start();
  }),
  /** Cutting a fruit, in layers: blade whoosh → crisp skin crunch → juicy squelch → knife hits the board. */
  slice: () => play((a) => {
    noise(a, 0, 0.16, "bandpass", 900, 4500, 0.45, 0.9, (x) => Math.sin(Math.PI * x) ** 2);
    noise(a, 0.13, 0.08, "highpass", 2800, 1600, 0.7, 0.7, (x) => (Math.random() < 0.3 ? 1 : 0.2) * (1 - x) ** 3);
    noise(a, 0.14, 0.22, "lowpass", 1100, 220, 0.9, 1.2, (x) => (1 - x) ** 2 * (0.7 + 0.3 * Math.sin(x * 60)));
    tone(a, 130, 0.19, 0.12, "sine", 0.45, 55);
  }),
  /** Correct pair: two rising chimes. */
  match: () => play((a) => { tone(a, 660, 0, 0.15, "sine", 0.25); tone(a, 990, 0.1, 0.25, "sine", 0.25); }),
  /** Wrong pair: a short falling buzz. */
  fail: () => play((a) => tone(a, 220, 0, 0.28, "square", 0.08, 120)),
};
