import type { Word } from "@/lib/api";

/** Levenshtein edit distance, character by character (works for kana and kanji alike). */
export function distance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return prev[b.length];
}

/** The word that looks most like `target` (random among the 3 closest, so rounds vary). */
export function closest(target: Word, words: Word[]): Word | undefined {
  const ranked = words
    .filter((w) => w.id !== target.id && w.term !== target.term && w.meaning !== target.meaning)
    .map((w) => ({ w, d: distance(w.term, target.term), len: Math.abs(w.term.length - target.term.length) }))
    .sort((x, y) => x.d - y.d || x.len - y.len);
  return ranked.slice(0, 3)[Math.floor(Math.random() * Math.min(3, ranked.length))]?.w;
}

console.assert(distance("かみ", "かむ") === 1 && distance("せき", "せかい") === 2 && distance("", "あお") === 2);
console.assert((() => {
  const w = (id: number, term: string) => ({ id, term, meaning: `m${id}` }) as Word;
  const pool = [w(1, "かみ"), w(2, "かむ"), w(3, "ありがとう"), w(4, "いただきます"), w(5, "おはようございます")];
  return ["かむ", "ありがとう", "いただきます"].includes(closest(pool[0], pool)!.term) && closest(pool[0], pool.slice(0, 2))!.term === "かむ";
})());
