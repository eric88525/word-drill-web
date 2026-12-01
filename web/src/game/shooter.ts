import { api, shuffle, type Word } from "@/lib/api";
import { sfx } from "@/lib/sfx";

export const SPEED_MULT: Record<string, number> = { 1: 1.8, 2: 1.35, 3: 1, 4: 0.75, 5: 0.5 }; // 1★ fastest … 5★ slowest
const SHIP_SPEED = 380, MISSILE_SPEED = 560, COOLDOWN = 0.25, RADIUS = 44;
export const MAX_LIVES = 3;

/** Typing mode answers: the whole meaning, or any one part of it ("高的；貴的" → "高的" or "貴的"). */
export function answers(meaning: string): string[] {
  const t = meaning.trim().toLowerCase();
  return [t, ...t.split(/[、，,；;／/]/).map((s) => s.trim())].filter(Boolean);
}
console.assert(answers("高的；貴的").join() === "高的；貴的,高的,貴的" && answers("貓").join() === "貓,貓");

type Meteor = { word: Word; correct: boolean; x: number; y: number; vy: number; rot: number; spin: number; hue: number; dead?: boolean };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string };
export type Hud = { score: number; lives: number; level: number };

export function createShooter(canvas: HTMLCanvasElement, opts: {
  typing: boolean;
  speed: () => string;
  allWords: Word[];
  onHud: (h: Hud) => void;
  onQuestion: (w: Word) => void;
  onOver: (h: Hud, missed: Word[]) => void;
  onPauseChange: (paused: boolean) => void;
  onStart: () => void;
}) {
  const ctx = canvas.getContext("2d")!;
  const W = canvas.width, H = canvas.height, SHIP_Y = H - 50, TYPE = opts.typing;
  let state: "ready" | "playing" | "paused" | "over" = "ready";
  let ship = { x: W / 2 }, missiles: { x: number; y: number; dead?: boolean }[] = [], meteors: Meteor[] = [], particles: Particle[] = [];
  let queue: Word[] = [], target: Word | undefined, missed: Word[] = [];
  let score = 0, lives = MAX_LIVES, streak = 0, level = 1, cooldown = 0, flash = 0, lastTime = performance.now(), raf = 0;
  const keys: Record<string, boolean> = {}, fresh = new Set<string>(), releaseLater = new Set<string>();
  const hud = () => opts.onHud({ score, lives, level });

  async function nextTarget() {
    if (!queue.length) queue = await api.pick(20); // weighted: often-missed words come up more
    return queue.shift()!;
  }

  async function newRound() {
    meteors = [];
    let words: Word[];
    if (TYPE) {
      words = [await nextTarget(), await nextTarget(), await nextTarget()];
      if (state !== "playing") return;
    } else {
      target = await nextTarget();
      if (state !== "playing") return;
      opts.onQuestion(target);
      const t = target;
      const others = shuffle(opts.allWords.filter((w) => w.id !== t.id && w.term !== t.term));
      const count = Math.min(others.length + 1, 3 + (Math.random() < 0.5 ? 1 : 0));
      words = shuffle([t, ...others.slice(0, count - 1)]);
    }
    const lane = W / words.length;
    const speed = (35 + level * 10) * SPEED_MULT[opts.speed()] * (TYPE ? 0.6 : 1); // typing is slower than aiming
    meteors = words.map((w, i) => ({
      word: w,
      correct: TYPE || w.id === target!.id,
      x: lane * i + lane / 2 + (Math.random() - 0.5) * (lane - RADIUS * 2) * 0.6,
      y: -RADIUS - Math.random() * 140,
      vy: speed * (0.85 + Math.random() * 0.3),
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.8,
      hue: 20 + Math.random() * 20,
    }));
  }

  function hitCorrect(m: Meteor) {
    m.dead = true;
    explode(m.x, m.y, "#7CFC8A");
    sfx.explode();
    api.result(m.word.id, true);
    score += 10 + (level - 1) * 2;
    streak++;
    if (streak % 5 === 0) level++;
    hud();
    if (!TYPE || meteors.every((x) => x.dead)) newRound();
  }

  function loseLife(m: Meteor, reason: "wrong" | "landed") {
    const w = TYPE ? m.word : target!;
    explode(m.x, Math.min(m.y, H - 10), "#ff5a4f");
    if (reason === "wrong") sfx.explode(); // shot down the wrong meteor; landing stays silent
    api.result(w.id, false);
    if (!missed.some((x) => x.id === w.id)) missed.push(w);
    lives--;
    hud();
    flash = 0.3;
    if (lives <= 0) { state = "over"; flash = 0; return opts.onOver({ score, lives, level }, missed); }
    if (reason === "landed" && (!TYPE || meteors.every((x) => x.dead))) newRound();
  }

  function update(dt: number) {
    const dir = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    ship.x = Math.min(W - 25, Math.max(25, ship.x + dir * SHIP_SPEED * dt));
    cooldown -= dt;
    if (!TYPE && keys.Space && cooldown <= 0) { missiles.push({ x: ship.x, y: SHIP_Y - 24 }); cooldown = COOLDOWN; }
    for (const ms of missiles) ms.y -= MISSILE_SPEED * dt;
    missiles = missiles.filter((ms) => ms.y > -20 && !ms.dead);
    for (const m of meteors) { m.y += m.vy * dt; m.rot += m.spin * dt; }

    for (const ms of missiles) {
      for (const m of meteors) {
        if (m.dead || ms.dead) continue;
        if ((ms.x - m.x) ** 2 + (ms.y - m.y) ** 2 < RADIUS ** 2) {
          ms.dead = m.dead = true;
          if (m.correct) return hitCorrect(m);
          loseLife(m, "wrong");
          if (state !== "playing") return;
        }
      }
    }
    meteors = meteors.filter((m) => !m.dead);

    for (const m of meteors) {
      if (m.y - RADIUS > H) {
        m.dead = true; // wrong meteors just leave the screen
        if (m.correct) {
          loseLife(m, "landed");
          if (!TYPE || state !== "playing") return;
        }
      }
    }
    meteors = meteors.filter((m) => !m.dead);

    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
    flash = Math.max(0, flash - dt);
  }

  function explode(x: number, y: number, color: string) {
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 220;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.5, color });
    }
  }

  function drawShip() {
    ctx.save();
    ctx.translate(ship.x, SHIP_Y);
    ctx.fillStyle = "#ff9d2e";
    ctx.beginPath(); ctx.moveTo(-7, 18); ctx.lineTo(0, 30 + Math.random() * 8); ctx.lineTo(7, 18); ctx.fill();
    ctx.fillStyle = "#d9e4f5";
    ctx.beginPath();
    ctx.moveTo(0, -26); ctx.lineTo(10, 0); ctx.lineTo(24, 14); ctx.lineTo(24, 20);
    ctx.lineTo(-24, 20); ctx.lineTo(-24, 14); ctx.lineTo(-10, 0); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#3a7bd5";
    ctx.beginPath(); ctx.ellipse(0, -6, 5, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawMeteor(m: Meteor) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.save();
    ctx.rotate(m.rot);
    const g = ctx.createRadialGradient(-12, -12, 6, 0, 0, RADIUS);
    g.addColorStop(0, `hsl(${m.hue}, 35%, 55%)`);
    g.addColorStop(1, `hsl(${m.hue}, 40%, 25%)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, r = RADIUS * (0.88 + ((i * 37) % 10) / 70);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.beginPath(); ctx.arc(14, 10, 7, 0, Math.PI * 2); ctx.arc(-16, 14, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Word on top, reading smaller underneath, so "ちょっと (chotto)" stays readable on a small meteor.
    const { term, reading } = m.word;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.75)"; ctx.fillStyle = "#fff";
    if (reading) { drawFitted(term, 22, -8); drawFitted(reading, 14, 14); }
    else drawFitted(term, 24, 1);
    ctx.restore();
  }

  function drawFitted(text: string, size: number, y: number) {
    ctx.font = `bold ${size}px "Noto Sans JP", sans-serif`;
    const maxW = RADIUS * 2 - 10, tw = ctx.measureText(text).width;
    if (tw > maxW) ctx.font = `bold ${Math.max(10, Math.floor((size * maxW) / tw))}px "Noto Sans JP", sans-serif`;
    ctx.strokeText(text, 0, y);
    ctx.fillText(text, 0, y);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (flash > 0) { ctx.fillStyle = `rgba(255,60,60,${flash})`; ctx.fillRect(0, 0, W, H); }
    for (const m of meteors) drawMeteor(m);
    ctx.fillStyle = "#ffe066";
    for (const ms of missiles) ctx.fillRect(ms.x - 2, ms.y - 10, 4, 14);
    for (const p of particles) { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
    ctx.globalAlpha = 1;
    if (!TYPE) drawShip();
  }

  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (state === "playing") update(dt);
    fresh.clear();
    for (const k of releaseLater) keys[k] = false;
    releaseLater.clear();
    draw();
  }

  function start() {
    ship = { x: W / 2 }; missiles = []; meteors = []; particles = []; queue = []; missed = [];
    score = 0; lives = MAX_LIVES; streak = 0; level = 1; cooldown = 0;
    state = "playing";
    lastTime = performance.now();
    hud();
    opts.onStart();
    newRound();
  }

  function togglePause() {
    if (state === "playing") { state = "paused"; opts.onPauseChange(true); }
    else if (state === "paused") { state = "playing"; lastTime = performance.now(); opts.onPauseChange(false); }
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof Element && e.target.closest("input, [role=combobox], [role=listbox]")) return; // typing box and menus
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
    if (e.code === "Space" && (state === "ready" || state === "over") && !e.repeat) return start();
    if (e.code === "KeyP") return togglePause();
    if (!keys[e.code]) fresh.add(e.code);
    keys[e.code] = true;
  };
  const onKeyUp = (e: KeyboardEvent) => {
    // A quick tap (down+up between frames) still counts for one frame.
    if (fresh.has(e.code)) releaseLater.add(e.code);
    else keys[e.code] = false;
  };
  const onBlur = () => { for (const k in keys) keys[k] = false; if (state === "playing") togglePause(); };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  raf = requestAnimationFrame(loop);

  return {
    start,
    togglePause,
    /** Typing mode: destroy the meteor whose word matches; returns true on a hit. */
    typeAnswer(value: string) {
      if (state !== "playing") return false;
      const v = value.trim().toLowerCase();
      const m = meteors.find((x) => !x.dead && answers(x.word.meaning).includes(v));
      if (m) hitCorrect(m);
      return !!m;
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    },
  };
}
