import { api, escapeHtml, setupThemePicker } from "./api.js";

setupThemePicker(document.getElementById("theme"));

const rowsEl = document.getElementById("word-rows");
const totalEl = document.getElementById("total");
const hintEl = document.getElementById("count-hint");
const msgEl = document.getElementById("import-msg");
const searchEl = document.getElementById("search");
let words = [];

function render() {
  const q = searchEl.value.trim().toLowerCase();
  const shown = q ? words.filter((w) => (w.term + " " + w.meaning).toLowerCase().includes(q)) : words;
  totalEl.textContent = `（共 ${words.length} 個）`;
  hintEl.textContent = words.length < 4 ? "⚠ 單字至少需要 4 個才能玩戰鬥機模式，請先匯入 CSV。" : "";
  rowsEl.innerHTML = shown.length
    ? shown.map((w) => `<tr><td>${escapeHtml(w.term)}</td><td>${escapeHtml(w.meaning)}</td>
        <td class="img-cell" data-id="${w.id}" title="點擊選圖（可替換），或把圖片拖到這裡">${w.image_url
          ? `<span class="thumb"><img src="${w.image_url}" alt=""><button class="img-del" title="移除圖片">✕</button></span>`
          : `<button class="secondary img-add">＋</button>`}</td>
        <td class="num"><button class="secondary del" data-id="${w.id}" title="刪除">✕</button></td></tr>`).join("")
    : `<tr><td colspan="4" class="muted">${words.length ? "沒有符合的單字" : "還沒有單字，先匯入 CSV 吧！"}</td></tr>`;
}

async function load() {
  try {
    words = await api.words();
  } catch (e) {
    msgEl.className = "msg error";
    msgEl.textContent = "無法載入單字：" + e.message;
  }
  render();
}

async function importFile(file) {
  if (!file) return;
  msgEl.className = "msg";
  msgEl.textContent = "匯入中…";
  try {
    const r = await api.importCsv(file);
    msgEl.textContent = `✅ 新增 ${r.inserted} 個，重複略過 ${r.skipped} 個` + (r.invalid ? `，格式錯誤 ${r.invalid} 列` : "") +
      (r.images_ok + r.images_failed ? `；圖片成功 ${r.images_ok} 張、失敗 ${r.images_failed} 張` : "");
    await load();
  } catch (e) {
    msgEl.className = "msg error";
    msgEl.textContent = "匯入失敗：" + e.message;
  }
}

document.getElementById("file").addEventListener("change", (e) => {
  importFile(e.target.files[0]);
  e.target.value = "";
});

const dz = document.getElementById("dropzone");
dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("over"); });
dz.addEventListener("dragleave", () => dz.classList.remove("over"));
dz.addEventListener("drop", (e) => {
  e.preventDefault();
  dz.classList.remove("over");
  importFile(e.dataTransfer.files[0]);
});

// ---------- Per-word images ----------
const imgInput = document.getElementById("img-file");
let imgTargetId = null;

async function setImage(id, file) {
  if (!file) return;
  msgEl.className = "msg";
  try {
    const { image_url } = await api.uploadImage(id, file);
    words.find((w) => String(w.id) === String(id)).image_url = image_url;
    render();
  } catch (e) {
    msgEl.className = "msg error";
    msgEl.textContent = "圖片上傳失敗：" + e.message;
  }
}

imgInput.addEventListener("change", () => {
  setImage(imgTargetId, imgInput.files[0]);
  imgInput.value = "";
});

rowsEl.addEventListener("dragover", (e) => { if (e.target.closest(".img-cell")) e.preventDefault(); });
rowsEl.addEventListener("drop", (e) => {
  const cell = e.target.closest(".img-cell");
  if (!cell) return;
  e.preventDefault();
  setImage(cell.dataset.id, e.dataTransfer.files[0]);
});

rowsEl.addEventListener("click", async (e) => {
  const cell = e.target.closest(".img-cell");
  if (cell && e.target.closest(".img-del")) {
    await api.deleteImage(cell.dataset.id);
    words.find((w) => String(w.id) === cell.dataset.id).image_url = null;
    return render();
  }
  if (cell) {
    imgTargetId = cell.dataset.id;
    return imgInput.click();
  }
  const btn = e.target.closest(".del");
  if (!btn) return;
  await api.deleteWord(btn.dataset.id);
  words = words.filter((w) => String(w.id) !== btn.dataset.id);
  render();
});

document.getElementById("clear-all").addEventListener("click", async () => {
  if (!words.length || !confirm(`確定要刪除全部 ${words.length} 個單字和它們的統計嗎？此動作無法復原。`)) return;
  await api.deleteAll();
  await load();
});

searchEl.addEventListener("input", render);
load();
