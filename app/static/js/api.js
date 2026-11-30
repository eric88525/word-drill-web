// Thin fetch wrappers for the backend API.
async function request(method, url, body) {
  const opts = { method, headers: {} };
  if (body instanceof FormData) opts.body = body;
  else if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).detail || msg; } catch {}
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  words: () => request("GET", "/api/words"),
  pick: (n) => request("GET", `/api/words/pick?n=${n}`),
  result: (id, correct) => request("POST", `/api/words/${id}/result`, { correct }).catch(console.error),
  importCsv: (file) => { const fd = new FormData(); fd.append("file", file); return request("POST", "/api/import", fd); },
  uploadImage: (id, file) => { const fd = new FormData(); fd.append("file", file); return request("POST", `/api/words/${id}/image`, fd); },
  deleteImage: (id) => request("DELETE", `/api/words/${id}/image`),
  deleteWord: (id) => request("DELETE", `/api/words/${id}`),
  deleteAll: () => request("DELETE", "/api/words"),
  resetStats: () => request("POST", "/api/stats/reset"),
};

export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Theme handling shared by all pages.
export const THEMES = { forest: "森林", desert: "沙漠", space: "宇宙", ocean: "海洋", sakura: "櫻花", snow: "雪地" };

export function getTheme() {
  try { return localStorage.getItem("theme") || "forest"; } catch { return "forest"; }
}

export function applyTheme(name) {
  document.body.dataset.theme = name;
  try { localStorage.setItem("theme", name); } catch {}
}

export function setupThemePicker(select) {
  select.innerHTML = Object.entries(THEMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
  select.value = getTheme();
  select.addEventListener("change", () => applyTheme(select.value));
}

applyTheme(getTheme());
