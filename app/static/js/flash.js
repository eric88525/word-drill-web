import { api, escapeHtml, setupThemePicker } from "./api.js";

const $ = (id) => document.getElementById(id);
setupThemePicker($("theme"));

const ROUND = 20;
let cards = [], i = 0, forgot = [], revealed = false;

async function start() {
  cards = await api.pick(ROUND); // weighted: often-missed words come up more
  i = 0; forgot = [];
  $("result").hidden = true;
  $("card").hidden = false;
  if (!cards.length) {
    $("meaning").innerHTML = `還沒有單字，<a href="/">先去匯入 CSV</a>。`;
    $("reveal").hidden = true;
    return;
  }
  show();
}

function show() {
  if (i >= cards.length) return finish();
  const c = cards[i];
  revealed = false;
  $("progress").textContent = `${i + 1} / ${cards.length}`;
  $("img").hidden = !c.image_url;
  if (c.image_url) $("img").src = c.image_url;
  $("meaning").textContent = c.meaning;
  $("term").textContent = c.term;
  $("term").hidden = true;
  $("reveal").hidden = false;
  $("grade").hidden = true;
}

function reveal() {
  if (revealed || i >= cards.length) return;
  revealed = true;
  $("term").hidden = false;
  $("reveal").hidden = true;
  $("grade").hidden = false;
}

function grade(ok) {
  if (!revealed) return;
  api.result(cards[i].id, ok);
  if (!ok) forgot.push(cards[i]);
  i++;
  show();
}

function finish() {
  $("card").hidden = true;
  $("result").hidden = false;
  $("result-text").textContent = `記得 ${cards.length - forgot.length} / ${cards.length} 個` + (forgot.length ? "，這些再多看幾眼：" : "，全部都記得！");
  $("forgot-list").innerHTML = forgot.map((w) => `<li>${escapeHtml(w.term)} — ${escapeHtml(w.meaning)}</li>`).join("");
}

$("reveal").addEventListener("click", reveal);
$("knew").addEventListener("click", () => grade(true));
$("forgot").addEventListener("click", () => grade(false));
$("again").addEventListener("click", start);

window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "SELECT") return;
  if (e.code === "Space") { e.preventDefault(); reveal(); }
  if (e.code === "ArrowRight") grade(true);
  if (e.code === "ArrowLeft") grade(false);
});

start().catch((e) => { $("meaning").textContent = "無法載入單字：" + e.message; });
