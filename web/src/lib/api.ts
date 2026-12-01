export type Word = {
  id: number;
  term: string;
  meaning: string;
  reading: string | null;
  correct_count: number;
  wrong_count: number;
  last_seen_at: string | null;
  image_url: string | null;
  weight: number;
};

/** How a word is shown in the games: "こえ (koe)" when it has a reading, otherwise just "こえ". */
export const label = (w: Word) => (w.reading ? `${w.term} (${w.reading})` : w.term);

export type ImportResult = { inserted: number; skipped: number; invalid: number; images_ok: number; images_failed: number };

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const opts: RequestInit = { method };
  if (body instanceof FormData) opts.body = body;
  else if (body !== undefined) {
    opts.headers = { "Content-Type": "application/json" };
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).detail || msg; } catch { /* not JSON */ }
    throw new Error(msg);
  }
  return res.json();
}

const form = (file: File) => { const fd = new FormData(); fd.append("file", file); return fd; };

export const api = {
  words: () => request<Word[]>("GET", "/api/words"),
  pick: (n: number) => request<Word[]>("GET", `/api/words/pick?n=${n}`),
  result: (id: number, correct: boolean) => request("POST", `/api/words/${id}/result`, { correct }).catch(console.error),
  importCsv: (file: File) => request<ImportResult>("POST", "/api/import", form(file)),
  uploadImage: (id: number, file: File) => request<{ image_url: string }>("POST", `/api/words/${id}/image`, form(file)),
  deleteImage: (id: number) => request("DELETE", `/api/words/${id}/image`),
  deleteWord: (id: number) => request("DELETE", `/api/words/${id}`),
  deleteAll: () => request("DELETE", "/api/words"),
  resetStats: () => request("POST", "/api/stats/reset"),
};

export function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** localStorage can throw (private mode, blocked storage); fall back silently. */
export const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};
