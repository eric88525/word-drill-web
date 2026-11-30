import { api, shuffle, escapeHtml, setupThemePicker } from "./api.js";

setupThemePicker(document.getElementById("theme"));

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
const $ = (id) => document.getElementById(id);
const overlay = $("overlay"), ovTitle = $("ov-title"), ovBody = $("ov-body"), ovBtn = $("ov-btn");

// Speed stars: 1 = fastest … 5 = slowest; 3 = the original speed.
const SPEED_MULT = { 1: 1.8, 2: 1.35, 3: 1, 4: 0.75, 5: 0.5 };
const speedSel = $("speed");
try { speedSel.value = localStorage.getItem("shooterSpeed") || "3"; } catch {}
speedSel.addEventListener("change", () => {
  try { localStorage.setItem("shooterSpeed", speedSel.value); } catch {}
  speedSel.blur(); // so Space starts the game instead of reopening the list
});

const SHIP_Y = H - 50, SHIP_SPEED = 380, MISSILE_SPEED = 560, COOLDOWN = 0.25, RADIUS = 44, MAX_LIVES = 3;

// Typing defense (?mode=type): meteors show the meaning, type the word to destroy them.
const TYPE = new URLSearchParams(location.search).get("mode") === "type";
const answerEl = $("answer");

// Accept "あお (ao)" typed in full, as "あお", or as "ao".
function answers(term) {
  const t = term.toLowerCase().trim();
  const inner = [...t.matchAll(/[(（]([^)）]*)[)）]/g)].map((m) => m[1].trim());
  return [t, t.replace(/\s*[(（][^)）]*[)）]\s*/g, "").trim(), ...inner].filter(Boolean);
}
console.assert(answers("あお (ao)").join() === "あお (ao),あお,ao" && answers("猫").join() === "猫,猫");

if (TYPE) {
  document.title = "背單字 - 打字防衛";
  document.querySelector('nav a[href="/shooter.html"]').classList.remove("active");
  document.querySelector('nav a[href="/shooter.html?mode=type"]').classList.add("active");
  ovTitle.textContent = "⌨ 打字防衛";
  ovBody.innerHTML = "隕石上寫著中文意思，在下方輸入對應的<b>單字</b>就能擊落！<br>單字像「あお (ao)」時，只打 あお 或 ao 也可以。隕石落地會損失一條命。";
  $("hint").textContent = "輸入單字擊落隕石 · Enter 清空";
  document.querySelector(".question").hidden = true;
  answerEl.hidden = false;
}

let allWords = [], queue = [];
let state = "ready"; // ready | playing | paused | over
let ship = { x: W / 2 }, missiles = [], meteors = [], particles = [];
let target, score, lives, streak, level, cooldown, missed, lastTime;
const keys = {}, fresh = new Set(), releaseLater = new Set();

// ---------- Data ----------
async function loadWords() {
  allWords = await api.words();
  if (allWords.length < 4) {
    ovTitle.textContent = "單字不夠";
    ovBody.innerHTML = `至少需要 4 個單字才能玩（目前 ${allWords.length} 個）。<br><a class="btn" href="/">去匯入 CSV</a>`;
    ovBtn.hidden = true;
    return false;
  }
  return true;
}

async function nextTarget() {
  if (!queue.length) queue = await api.pick(20); // weighted: often-missed words come up more
  return queue.shift();
}

// ---------- Game flow ----------
function reset() {
  ship = { x: W / 2 };
  missiles = []; meteors = []; particles = [];
  score = 0; lives = MAX_LIVES; streak = 0; level = 1; cooldown = 0; missed = [];
  queue = [];
  updateHud();
}

async function newRound() {
  meteors = [];
  let words;
  if (TYPE) {
    words = [await nextTarget(), await nextTarget(), await nextTarget()];
    if (state !== "playing") return;
  } else {
    target = await nextTarget();
    if (state !== "playing") return;
    $("question").textContent = target.meaning;
    $("q-img").hidden = !target.image_url;
    if (target.image_url) $("q-img").src = target.image_url;
    const others = shuffle(allWords.filter((w) => w.id !== target.id && w.term !== target.term));
    const count = Math.min(others.length + 1, 3 + (Math.random() < 0.5 ? 1 : 0));
    words = shuffle([target, ...others.slice(0, count - 1)]);
  }
  const lane = W / words.length;
  const speed = (35 + level * 10) * SPEED_MULT[speedSel.value] * (TYPE ? 0.6 : 1); // typing is slower than aiming
  meteors = words.map((w, i) => ({
    word: w,
    correct: TYPE || w.id === target.id,
    x: lane * i + lane / 2 + (Math.random() - 0.5) * (lane - RADIUS * 2) * 0.6,
    y: -RADIUS - Math.random() * 140,
    vy: speed * (0.85 + Math.random() * 0.3),
    rot: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.8,
    hue: 20 + Math.random() * 20,
  }));
}

function hitCorrect(m) {
  m.dead = true;
  explode(m.x, m.y, "#7CFC8A");
  api.result(m.word.id, true);
  score += 10 + (level - 1) * 2;
  streak++;
  if (streak % 5 === 0) level++;
  updateHud();
  if (!TYPE || meteors.every((x) => x.dead)) newRound();
}

function loseLife(m, reason) {
  const w = TYPE ? m.word : target;
  explode(m.x, Math.min(m.y, H - 10), "#ff5a4f");
  api.result(w.id, false);
  if (!missed.some((x) => x.id === w.id)) missed.push(w);
  lives--;
  updateHud();
  flash = 0.3;
  if (lives <= 0) return gameOver();
  if (reason === "landed" && (!TYPE || meteors.every((x) => x.dead))) newRound();
}

function gameOver() {
  state = "over";
  flash = 0;
  answerEl.blur(); // so Space restarts instead of typing a space
  ovTitle.textContent = "Game Over";
  ovBody.innerHTML = `分數：<b>${score}</b>　等級：${level}` +
    (missed.length ? `<br>需要再複習的單字：<ul>${missed.map((w) =>
      `<li>${escapeHtml(w.term)} — ${escapeHtml(w.meaning)}</li>`).join("")}</ul>` : "");
  ovBtn.textContent = "再玩一次（空白鍵）";
  ovBtn.hidden = false;
  overlay.hidden = false;
}

function start() {
  reset();
  state = "playing";
  overlay.hidden = true;
  lastTime = performance.now();
  if (TYPE) { answerEl.value = ""; answerEl.focus(); }
  newRound();
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    ovTitle.textContent = "暫停";
    ovBody.textContent = "按 P 繼續";
    ovBtn.hidden = true;
    overlay.hidden = false;
  } else if (state === "paused") {
    state = "playing";
    overlay.hidden = true;
    lastTime = performance.now();
  }
}

function updateHud() {
  $("score").textContent = score;
  $("lives").textContent = "❤".repeat(Math.max(lives, 0)) + "♡".repeat(MAX_LIVES - Math.max(lives, 0));
  $("level").textContent = level;
}

// ---------- Update ----------
let flash = 0;

function update(dt) {
  const dir = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
  ship.x = Math.min(W - 25, Math.max(25, ship.x + dir * SHIP_SPEED * dt));

  cooldown -= dt;
  if (!TYPE && keys.Space && cooldown <= 0) {
    missiles.push({ x: ship.x, y: SHIP_Y - 24 });
    cooldown = COOLDOWN;
  }

  for (const ms of missiles) ms.y -= MISSILE_SPEED * dt;
  missiles = missiles.filter((ms) => ms.y > -20 && !ms.dead);

  for (const m of meteors) {
    m.y += m.vy * dt;
    m.rot += m.spin * dt;
  }

  // Missile ↔ meteor collisions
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

  // Meteors reaching the ground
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

  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);
  flash = Math.max(0, flash - dt);
}

function explode(x, y, color) {
  for (let i = 0; i < 28; i++) {
    const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 220;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.5, color });
  }
}

// ---------- Draw ----------
function drawShip() {
  const { x } = ship, y = SHIP_Y;
  ctx.save();
  ctx.translate(x, y);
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

function drawMeteor(m) {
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

  // Text (not rotated), shrunk to fit
  const label = TYPE ? m.word.meaning : m.word.term;
  let size = 24;
  ctx.font = `bold ${size}px "Noto Sans JP", sans-serif`;
  const maxW = RADIUS * 2 - 10;
  const tw = ctx.measureText(label).width;
  if (tw > maxW) { size = Math.max(10, Math.floor((size * maxW) / tw)); ctx.font = `bold ${size}px "Noto Sans JP", sans-serif`; }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.75)";
  ctx.strokeText(label, 0, 1);
  ctx.fillStyle = "#fff";
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  if (flash > 0) { ctx.fillStyle = `rgba(255,60,60,${flash})`; ctx.fillRect(0, 0, W, H); }
  for (const m of meteors) drawMeteor(m);
  ctx.fillStyle = "#ffe066";
  for (const ms of missiles) { ctx.fillRect(ms.x - 2, ms.y - 10, 4, 14); }
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  if (!TYPE) drawShip();
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (state === "playing") update(dt);
  fresh.clear();
  for (const k of releaseLater) keys[k] = false;
  releaseLater.clear();
  draw();
}

// ---------- Input ----------
window.addEventListener("keydown", (e) => {
  if (e.target === answerEl && state === "playing") return; // let the player type freely
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
  if (e.code === "Space" && (state === "ready" || state === "over") && !ovBtn.hidden && !e.repeat) return start();
  if (e.code === "KeyP") { e.preventDefault(); return togglePause(); }
  if (!keys[e.code]) fresh.add(e.code);
  keys[e.code] = true;
});
window.addEventListener("keyup", (e) => {
  // A quick tap (down+up between frames) still counts for one frame.
  if (fresh.has(e.code)) releaseLater.add(e.code);
  else keys[e.code] = false;
});
window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; if (state === "playing") togglePause(); });
ovBtn.addEventListener("click", () => { ovBtn.blur(); start(); });

function checkAnswer(e) {
  if (state !== "playing" || e.isComposing) return; // wait until the IME commits the text
  const v = answerEl.value.trim().toLowerCase();
  const m = meteors.find((x) => !x.dead && answers(x.word.term).includes(v));
  if (m) { answerEl.value = ""; hitCorrect(m); }
}
answerEl.addEventListener("input", checkAnswer);
answerEl.addEventListener("compositionend", checkAnswer);
answerEl.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) answerEl.value = ""; });

lastTime = performance.now();
requestAnimationFrame(loop);
loadWords().catch((e) => {
  ovTitle.textContent = "無法載入單字";
  ovBody.textContent = e.message;
  ovBtn.hidden = true;
});
