import { useEffect, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, type Word } from "@/lib/api";

const MODES = [
  ["#/match", "🧩", "配對模式", "自訂多宮格，把單字和意思配成一對"],
  ["#/shooter", "🚀", "戰鬥機模式", "左右移動、空白鍵發射，擊落正確的單字隕石"],
  ["#/flash", "🃏", "閃卡", "看中文和圖先想答案，再翻牌自評記得或忘了"],
  ["#/type", "⌨️", "打字防衛", "隕石寫著中文，打出單字把它擊落"],
  ["#/stats", "📊", "學習統計", "每個單字答對 / 答錯幾次"],
];

export default function Library() {
  const [words, setWords] = useState<Word[]>([]);
  const [query, setQuery] = useState("");
  const [msg, setMsg] = useState<{ text: string; error?: boolean }>({ text: "" });
  const [dragOver, setDragOver] = useState(false);
  const imgInput = useRef<HTMLInputElement>(null);
  const imgTarget = useRef<number | null>(null);

  const load = () => api.words().then(setWords).catch((e) => setMsg({ text: "無法載入單字：" + e.message, error: true }));
  useEffect(() => { load(); }, []);

  async function importFile(file?: File) {
    if (!file) return;
    setMsg({ text: "匯入中…" });
    try {
      const r = await api.importCsv(file);
      setMsg({
        text: `✅ 新增 ${r.inserted} 個，重複略過 ${r.skipped} 個` + (r.invalid ? `，格式錯誤 ${r.invalid} 列` : "") +
          (r.images_ok + r.images_failed ? `；圖片成功 ${r.images_ok} 張、失敗 ${r.images_failed} 張` : ""),
      });
      load();
    } catch (e) {
      setMsg({ text: "匯入失敗：" + (e as Error).message, error: true });
    }
  }

  async function setImage(id: number, file?: File) {
    if (!file) return;
    try {
      const { image_url } = await api.uploadImage(id, file);
      setWords((ws) => ws.map((w) => (w.id === id ? { ...w, image_url } : w)));
    } catch (e) {
      setMsg({ text: "圖片上傳失敗：" + (e as Error).message, error: true });
    }
  }

  async function removeImage(id: number) {
    await api.deleteImage(id);
    setWords((ws) => ws.map((w) => (w.id === id ? { ...w, image_url: null } : w)));
  }

  async function removeWord(id: number) {
    await api.deleteWord(id);
    setWords((ws) => ws.filter((w) => w.id !== id));
  }

  async function clearAll() {
    if (!words.length || !confirm(`確定要刪除全部 ${words.length} 個單字和它們的統計嗎？此動作無法復原。`)) return;
    await api.deleteAll();
    load();
  }

  const dropCsv = (e: DragEvent) => { e.preventDefault(); setDragOver(false); importFile(e.dataTransfer.files[0]); };
  const q = query.trim().toLowerCase();
  const shown = q ? words.filter((w) => `${w.term} ${w.meaning}`.toLowerCase().includes(q)) : words;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>開始練習</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
            {MODES.map(([href, icon, title, desc]) => (
              <a key={href} href={href} className="rounded-xl border bg-background/60 p-4 transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="text-3xl">{icon}</div>
                <div className="mt-1 font-semibold">{title}</div>
                <div className="text-sm text-muted-foreground">{desc}</div>
              </a>
            ))}
          </div>
          {words.length < 4 && <p className="mt-3 text-sm text-muted-foreground">⚠ 單字至少需要 4 個才能玩戰鬥機模式，請先匯入 CSV。</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>匯入 CSV</CardTitle></CardHeader>
        <CardContent>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={dropCsv}
            className={`rounded-xl border-2 border-dashed p-5 text-center ${dragOver ? "bg-muted" : ""}`}>
            <p className="mb-3">把 CSV 檔拖到這裡，或{" "}
              <label className="inline-block cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground">
                選擇檔案
                <input type="file" accept=".csv,text/csv" hidden onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </p>
            <div className="inline-block max-w-full overflow-x-auto text-left text-sm text-muted-foreground">
              <table className="mx-auto [&_td]:px-2.5 [&_td]:py-0.5 [&_td]:whitespace-nowrap [&_th]:px-2.5 [&_th]:whitespace-nowrap">
                <thead><tr><th>第 1 欄</th><th>第 2 欄</th><th>第 3 欄（可不填）</th></tr></thead>
                <tbody>
                  <tr><td>單字</td><td>中文意思</td><td>圖片網址</td></tr>
                  <tr><td>猫</td><td>貓</td><td>https://…/cat.jpg</td></tr>
                  <tr><td>食べる</td><td>吃</td><td /></tr>
                </tbody>
              </table>
              <ul className="mt-2 list-disc pl-5">
                <li>用 Excel 編輯後，「另存新檔 → <b>CSV UTF-8（逗號分隔）</b>」，否則中文會變亂碼。</li>
                <li>第一列放標題或直接放單字都可以。</li>
                <li>中文意思和已有單字重複的會自動略過。</li>
              </ul>
            </div>
          </div>
          <p className={`mt-2 min-h-5 text-sm ${msg.error ? "text-destructive" : ""}`}>{msg.text}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center gap-3">
          <CardTitle>單字列表 <span className="text-sm font-normal text-muted-foreground">（共 {words.length} 個）</span></CardTitle>
          <span className="flex-1" />
          <Input type="search" placeholder="搜尋…" value={query} onChange={(e) => setQuery(e.target.value)} className="w-48" />
          <Button variant="destructive" onClick={clearAll}>全部刪除</Button>
        </CardHeader>
        <CardContent className="max-h-[60vh] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead>單字</TableHead><TableHead>意思</TableHead><TableHead title="點擊選圖，或把圖片拖到格子上">圖片</TableHead><TableHead /></TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((w) => (
                <TableRow key={w.id}>
                  <TableCell>{w.term}</TableCell>
                  <TableCell>{w.meaning}</TableCell>
                  <TableCell
                    title="點擊選圖（可替換），或把圖片拖到這裡"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); setImage(w.id, e.dataTransfer.files[0]); }}>
                    {w.image_url ? (
                      <span className="relative inline-block">
                        <img src={w.image_url} alt="" className="size-10 cursor-pointer rounded-md object-cover"
                          onClick={() => { imgTarget.current = w.id; imgInput.current?.click(); }} />
                        <button aria-label="移除圖片" onClick={() => removeImage(w.id)}
                          className="absolute -top-1.5 -right-1.5 rounded-full bg-destructive px-1 text-[10px] leading-4 text-white">✕</button>
                      </span>
                    ) : (
                      <Button variant="outline" size="sm" aria-label="加入圖片"
                        onClick={() => { imgTarget.current = w.id; imgInput.current?.click(); }}>＋</Button>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" aria-label="刪除單字" onClick={() => removeWord(w.id)}>✕</Button>
                  </TableCell>
                </TableRow>
              ))}
              {!shown.length && (
                <TableRow><TableCell colSpan={4} className="text-muted-foreground">{words.length ? "沒有符合的單字" : "還沒有單字，先匯入 CSV 吧！"}</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <input ref={imgInput} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden
        onChange={(e) => { setImage(imgTarget.current!, e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
