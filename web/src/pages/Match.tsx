import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, label, shuffle, store } from "@/lib/api";
import { sfx } from "@/lib/sfx";

type Tile = { key: string; id: number; side: "a" | "b"; text: string; img: string | null };
const clamp = (v: number) => Math.min(8, Math.max(2, v || 4));

export default function Match() {
  const saved = JSON.parse(store.get("matchSize") || "null") as { rows: number; cols: number } | null;
  const [rows, setRows] = useState(saved?.rows ?? 4);
  const [cols, setCols] = useState(saved?.cols ?? 4);
  const [msg, setMsg] = useState({ text: "", error: false });
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [selected, setSelected] = useState<Tile | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [shaking, setShaking] = useState<string[]>([]);
  const [errors, setErrors] = useState(0);
  const [start, setStart] = useState(0);
  const [now, setNow] = useState(0);
  const [boardCols, setBoardCols] = useState(4);

  const pairs = tiles.length / 2, matched = done.size / 2, finished = pairs > 0 && matched === pairs;
  const secs = Math.floor((now - start) / 1000);

  useEffect(() => {
    if (!start || finished) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [start, finished]);

  async function newGame() {
    const r = clamp(rows), c = clamp(cols);
    setRows(r); setCols(c);
    if ((r * c) % 2) return setMsg({ text: `${r} × ${c} = ${r * c} 格是奇數，無法兩兩配對，請把列或行改成偶數。`, error: true });
    store.set("matchSize", JSON.stringify({ rows: r, cols: c }));
    let words;
    try { words = await api.pick((r * c) / 2); } catch (e) { return setMsg({ text: "無法載入單字：" + (e as Error).message, error: true }); }
    if (words.length < 2) return setMsg({ text: "單字不夠，請先到單字庫匯入 CSV。", error: true });
    setMsg({ text: words.length < (r * c) / 2 ? `單字只有 ${words.length} 個，格子數已自動減少。` : "", error: false });
    setTiles(shuffle(words.flatMap((w) => [
      { key: `${w.id}a`, id: w.id, side: "a" as const, text: label(w), img: null },
      { key: `${w.id}b`, id: w.id, side: "b" as const, text: w.meaning, img: w.image_url },
    ])));
    setBoardCols(c);
    setSelected(null); setDone(new Set()); setErrors(0);
    setStart(Date.now()); setNow(Date.now());
  }
  useEffect(() => { newGame(); }, []);

  function click(t: Tile) {
    if (done.has(t.key)) return;
    if (!selected || selected.side === t.side) return setSelected(selected?.key === t.key ? null : t);
    setSelected(null);
    if (t.id === selected.id) {
      sfx.match();
      api.result(t.id, true);
      setDone((d) => new Set(d).add(t.key).add(selected.key));
    } else {
      sfx.fail();
      api.result(selected.id, false); // the first card picked is the word the player didn't know
      setErrors((n) => n + 1);
      setShaking([t.key, selected.key]);
      setTimeout(() => setShaking([]), 400);
    }
  }

  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2">
          列 <Input type="number" min={2} max={8} value={rows} onChange={(e) => setRows(+e.target.value)} className="w-16" />
          × 行 <Input type="number" min={2} max={8} value={cols} onChange={(e) => setCols(+e.target.value)} className="w-16" />
          <Button onClick={newGame}>開始 / 重新洗牌</Button>
          <span className="text-sm text-muted-foreground">點一張單字卡，再點它的意思配成一對。</span>
          {msg.text && <p className={`w-full text-sm ${msg.error ? "text-destructive" : ""}`}>{msg.text}</p>}
        </CardContent>
      </Card>

      <div className="flex w-fit gap-4 rounded-full bg-black/40 px-4 py-1.5 font-bold text-white">
        <span>⏱ {secs} 秒</span><span>✅ {matched} / {pairs}</span><span>❌ {errors}</span>
      </div>

      {finished ? (
        <Card className="text-center">
          <CardContent className="space-y-3">
            <h2 className="text-2xl font-bold">🎉 完成！</h2>
            <p>用了 {secs} 秒，配對 {pairs} 組，錯誤 {errors} 次。</p>
            <div className="flex justify-center gap-2">
              <Button onClick={newGame}>再來一局</Button>
              <Button variant="outline" render={<a href="#/stats" />}>看統計</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${boardCols}, 1fr)` }}>
          {tiles.map((t) => (
            <button key={t.key} onClick={() => click(t)}
              style={{ background: `var(--tile-${t.side}, var(--card))` }}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border-3 p-2 text-lg break-words text-foreground shadow-md transition
                ${done.has(t.key) ? "pointer-events-none scale-75 opacity-0" : "hover:scale-[1.03]"}
                ${selected?.key === t.key ? "scale-105 border-primary" : "border-transparent"}
                ${shaking.includes(t.key) ? "shake border-destructive" : ""}`}>
              {t.img && <img src={t.img} alt="" className="max-h-16 max-w-full rounded-md object-contain" />}
              <span>{t.text}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
