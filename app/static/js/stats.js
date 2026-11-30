import { api, escapeHtml, setupThemePicker } from "./api.js";

setupThemePicker(document.getElementById("theme"));

const rowsEl = document.getElementById("rows");
const searchEl = document.getElementById("search");
const summaryEl = document.getElementById("summary");
const headers = document.querySelectorAll("th.sortable");
let words = [];
let sortKey = "wrong_count";
let sortDir = -1; // -1 = descending

function accuracy(w) {
  const total = w.correct_count + w.wrong_count;
  return total ? w.correct_count / total : null;
}

function accColor(a) {
  // 0 → red, 1 → green
  return `hsl(${Math.round(a * 120)}, 70%, 40%)`;
}

function render() {
  const q = searchEl.value.trim().toLowerCase();
  let list = q ? words.filter((w) => (w.term + " " + w.meaning).toLowerCase().includes(q)) : [...words];
  list.sort((a, b) => {
    let va = sortKey === "accuracy" ? accuracy(a) ?? -1 : a[sortKey];
    let vb = sortKey === "accuracy" ? accuracy(b) ?? -1 : b[sortKey];
    if (typeof va === "string") return va.localeCompare(vb) * sortDir;
    return (va - vb) * sortDir || b.wrong_count - a.wrong_count;
  });

  headers.forEach((th) => {
    th.textContent = th.textContent.replace(/ [▲▼]$/, "") + (th.dataset.key === sortKey ? (sortDir > 0 ? " ▲" : " ▼") : "");
  });

  const maxW = Math.max(1, ...words.map((w) => w.weight));
  rowsEl.innerHTML = list.length
    ? list.map((w) => {
        const a = accuracy(w);
        return `<tr>
          <td>${escapeHtml(w.term)}</td>
          <td>${escapeHtml(w.meaning)}</td>
          <td class="num">${w.correct_count}</td>
          <td class="num">${w.wrong_count}</td>
          <td class="num acc" style="color:${a === null ? "inherit" : accColor(a)}">${a === null ? "—" : Math.round(a * 100) + "%"}</td>
          <td class="num"><span class="bar" style="width:${Math.round((w.weight / maxW) * 60)}px"></span> ${w.weight}</td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="6" class="muted">${words.length ? "沒有符合的單字" : "還沒有單字"}</td></tr>`;

  const practiced = words.filter((w) => w.correct_count + w.wrong_count > 0).length;
  const c = words.reduce((s, w) => s + w.correct_count, 0);
  const wr = words.reduce((s, w) => s + w.wrong_count, 0);
  summaryEl.textContent = `共 ${words.length} 個單字，已練習 ${practiced} 個；累計答對 ${c} 次、答錯 ${wr} 次` +
    (c + wr ? `，整體正確率 ${Math.round((c / (c + wr)) * 100)}%` : "");
}

headers.forEach((th) => th.addEventListener("click", () => {
  if (sortKey === th.dataset.key) sortDir = -sortDir;
  else { sortKey = th.dataset.key; sortDir = ["term", "meaning"].includes(sortKey) ? 1 : -1; }
  render();
}));

searchEl.addEventListener("input", render);

document.getElementById("reset").addEventListener("click", async () => {
  if (!confirm("確定要把所有單字的答對 / 答錯次數歸零嗎？")) return;
  await api.resetStats();
  await load();
});

async function load() {
  try {
    words = await api.words();
  } catch (e) {
    summaryEl.textContent = "無法載入：" + e.message;
  }
  render();
}

load();
