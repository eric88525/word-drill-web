import { api, shuffle, escapeHtml, setupThemePicker } from "./api.js";

setupThemePicker(document.getElementById("theme"));

const $ = (id) => document.getElementById(id);
const rowsIn = $("rows"), colsIn = $("cols"), board = $("board"), msg = $("msg");
let selected = null, matched = 0, totalPairs = 0, errors = 0, startTime = 0, timer = null;

try {
  const saved = JSON.parse(localStorage.getItem("matchSize") || "null");
  if (saved) { rowsIn.value = saved.rows; colsIn.value = saved.cols; }
} catch {}

function setMsg(text, isError = false) {
  msg.textContent = text;
  msg.className = "msg" + (isError ? " error" : "");
}

async function start() {
  const rows = Math.min(8, Math.max(2, parseInt(rowsIn.value) || 4));
  const cols = Math.min(8, Math.max(2, parseInt(colsIn.value) || 4));
  rowsIn.value = rows; colsIn.value = cols;
  if ((rows * cols) % 2) {
    setMsg(`${rows} × ${cols} = ${rows * cols} 格是奇數，無法兩兩配對，請把列或行改成偶數。`, true);
    return;
  }
  try { localStorage.setItem("matchSize", JSON.stringify({ rows, cols })); } catch {}

  let words;
  try {
    words = await api.pick((rows * cols) / 2);
  } catch (e) {
    setMsg("無法載入單字：" + e.message, true);
    return;
  }
  if (words.length < 2) {
    setMsg("單字不夠，請先到單字庫匯入 CSV。", true);
    return;
  }
  setMsg(words.length < (rows * cols) / 2 ? `單字只有 ${words.length} 個，格子數已自動減少。` : "");

  const tiles = shuffle(words.flatMap((w) => [
    { id: w.id, side: "a", text: w.term },
    { id: w.id, side: "b", text: w.meaning, img: w.image_url },
  ]));
  board.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  board.innerHTML = tiles.map((t) =>
    `<div class="tile ${t.side}" data-id="${t.id}" data-side="${t.side}">${t.img ? `<img src="${t.img}" alt="">` : ""}<span>${escapeHtml(t.text)}</span></div>`).join("");

  selected = null; matched = 0; errors = 0; totalPairs = words.length;
  $("result").hidden = true;
  $("pairs").textContent = 0; $("total").textContent = totalPairs; $("errors").textContent = 0;
  startTime = Date.now();
  clearInterval(timer);
  timer = setInterval(() => { $("time").textContent = Math.floor((Date.now() - startTime) / 1000); }, 250);
}

board.addEventListener("click", (e) => {
  const tile = e.target.closest(".tile");
  if (!tile || tile.classList.contains("done")) return;

  if (!selected) { selected = tile; tile.classList.add("selected"); return; }
  if (tile === selected) { tile.classList.remove("selected"); selected = null; return; }
  if (tile.dataset.side === selected.dataset.side) {
    // Same side: just switch the selection.
    selected.classList.remove("selected");
    selected = tile; tile.classList.add("selected");
    return;
  }

  const first = selected;
  first.classList.remove("selected");
  selected = null;

  if (tile.dataset.id === first.dataset.id) {
    first.classList.add("done"); tile.classList.add("done");
    api.result(first.dataset.id, true);
    matched++;
    $("pairs").textContent = matched;
    if (matched === totalPairs) finish();
  } else {
    errors++;
    $("errors").textContent = errors;
    api.result(first.dataset.id, false);
    for (const t of [first, tile]) {
      t.classList.remove("wrong");
      void t.offsetWidth; // restart animation
      t.classList.add("wrong");
      setTimeout(() => t.classList.remove("wrong"), 400);
    }
  }
});

function finish() {
  clearInterval(timer);
  const secs = Math.round((Date.now() - startTime) / 1000);
  $("result-text").textContent = `用了 ${secs} 秒，配對 ${totalPairs} 組，錯誤 ${errors} 次。`;
  $("result").hidden = false;
}

$("start").addEventListener("click", start);
$("again").addEventListener("click", start);
start();
