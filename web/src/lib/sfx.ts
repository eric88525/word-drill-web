// Sound effects: synthesized with Web Audio, except the recorded fruit slice.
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
  /** Cutting a fruit: a recorded slash (web/public/sounds/slice.mp3); a fresh element per cut so quick cuts can overlap. */
  slice: () => { try { new Audio("/sounds/slice.mp3").play().catch(() => {}); } catch { /* no sound */ } },
  /** Correct pair: two rising chimes. */
  match: () => play((a) => { tone(a, 660, 0, 0.15, "sine", 0.25); tone(a, 990, 0.1, 0.25, "sine", 0.25); }),
  /** Wrong pair: a short falling buzz. */
  fail: () => play((a) => tone(a, 220, 0, 0.28, "square", 0.08, 120)),
};
