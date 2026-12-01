import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, label, type Word } from "@/lib/api";

type Key = "term" | "meaning" | "correct_count" | "wrong_count" | "accuracy" | "weight";
const COLS: [Key, string][] = [
  ["term", "單字"], ["meaning", "意思"], ["correct_count", "答對"], ["wrong_count", "答錯"], ["accuracy", "正確率"], ["weight", "出題權重"],
];

const accuracy = (w: Word) => { const t = w.correct_count + w.wrong_count; return t ? w.correct_count / t : null; };

export default function Stats() {
  const [words, setWords] = useState<Word[]>([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: "wrong_count", dir: -1 });
  const [error, setError] = useState("");

  const load = () => api.words().then(setWords).catch((e) => setError("無法載入：" + e.message));
  useEffect(() => { load(); }, []);

  async function reset() {
    if (!confirm("確定要把所有單字的答對 / 答錯次數歸零嗎？")) return;
    await api.resetStats();
    load();
  }

  const value = (w: Word) => (sort.key === "accuracy" ? accuracy(w) ?? -1 : w[sort.key]);
  const q = query.trim().toLowerCase();
  const list = (q ? words.filter((w) => `${label(w)} ${w.meaning}`.toLowerCase().includes(q)) : [...words]).sort((a, b) => {
    const va = value(a), vb = value(b);
    if (typeof va === "string") return va.localeCompare(vb as string) * sort.dir;
    return ((va as number) - (vb as number)) * sort.dir || b.wrong_count - a.wrong_count;
  });
  const maxW = Math.max(1, ...words.map((w) => w.weight));
  const c = words.reduce((s, w) => s + w.correct_count, 0), wr = words.reduce((s, w) => s + w.wrong_count, 0);
  const practiced = words.filter((w) => w.correct_count + w.wrong_count > 0).length;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center gap-3">
        <CardTitle>學習統計</CardTitle>
        <span className="flex-1" />
        <Input type="search" placeholder="搜尋…" value={query} onChange={(e) => setQuery(e.target.value)} className="w-48" />
        <Button variant="destructive" onClick={reset}>重設統計</Button>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground">
          {error || `共 ${words.length} 個單字，已練習 ${practiced} 個；累計答對 ${c} 次、答錯 ${wr} 次` +
            (c + wr ? `，整體正確率 ${Math.round((c / (c + wr)) * 100)}%` : "")}
        </p>
        <p className="text-sm text-muted-foreground">「出題權重」越高，這個字在練習中出現得越頻繁。答錯會提高權重，答對會降低權重。</p>
        <div className="max-h-[65vh] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {COLS.map(([key, label]) => (
                  <TableHead key={key} className={`cursor-pointer select-none ${key === "term" || key === "meaning" ? "" : "text-right"}`}
                    onClick={() => setSort((s) => s.key === key ? { key, dir: (-s.dir) as 1 | -1 } : { key, dir: key === "term" || key === "meaning" ? 1 : -1 })}>
                    {label}{sort.key === key ? (sort.dir > 0 ? " ▲" : " ▼") : ""}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((w) => {
                const a = accuracy(w);
                return (
                  <TableRow key={w.id}>
                    <TableCell>{label(w)}</TableCell>
                    <TableCell>{w.meaning}</TableCell>
                    <TableCell className="text-right">{w.correct_count}</TableCell>
                    <TableCell className="text-right">{w.wrong_count}</TableCell>
                    <TableCell className="text-right font-bold" style={a === null ? undefined : { color: `hsl(${Math.round(a * 120)}, 70%, 40%)` }}>
                      {a === null ? "—" : `${Math.round(a * 100)}%`}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="mr-1.5 inline-block h-2 rounded bg-primary align-middle" style={{ width: Math.round((w.weight / maxW) * 60) }} />
                      {w.weight}
                    </TableCell>
                  </TableRow>
                );
              })}
              {!list.length && <TableRow><TableCell colSpan={6} className="text-muted-foreground">{words.length ? "沒有符合的單字" : "還沒有單字"}</TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
