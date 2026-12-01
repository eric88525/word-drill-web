import { useEffect, useMemo, useRef, useState } from "react";
import {
  CellStyleModule, ClientSideRowModelModule, CsvExportModule, ModuleRegistry, QuickFilterModule, themeQuartz, type ColDef, type ICellRendererParams,
} from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, store, type Word } from "@/lib/api";

// Only what this table uses: the full community bundle triples the JS size.
ModuleRegistry.registerModules([CellStyleModule, ClientSideRowModelModule, QuickFilterModule, CsvExportModule]);

// Follow the app's shadcn tokens so the grid matches every theme, including dark.
const gridTheme = themeQuartz.withParams({
  accentColor: "var(--primary)",
  backgroundColor: "var(--card)",
  foregroundColor: "var(--card-foreground)",
  borderColor: "var(--border)",
  headerBackgroundColor: "var(--muted)",
  fontFamily: "inherit",
  fontSize: 14,
});

const MODES = [
  ["#/match", "🧩", "配對模式", "自訂多宮格，把單字和意思配成一對"],
  ["#/shooter", "🚀", "戰鬥機模式", "左右移動、空白鍵發射，擊落正確的單字隕石"],
  ["#/flash", "🃏", "閃卡", "看中文和圖先想答案，再翻牌自評記得或忘了"],
  ["#/type", "⌨️", "打字防衛", "隕石寫著單字，打出中文意思把它擊落"],
  ["#/fruit", "🔪", "水果店", "看中文，從兩個長得很像的日文裡切開正確的水果"],
  ["#/stats", "📊", "學習統計", "每個單字答對 / 答錯幾次"],
];

const CSV_HELP = "每列：單字,中文意思,發音,圖片網址（第 3、4 欄可不填）\n舊格式「こえ (koe),聲音」會自動拆成單字和發音。\n用 Excel 編輯後請「另存新檔 → CSV UTF-8（逗號分隔）」，否則中文會變亂碼。\n中文意思和已有單字重複的會自動略過。";

export default function Library() {
  const [words, setWords] = useState<Word[]>([]);
  const [query, setQuery] = useState("");
  const [msg, setMsg] = useState<{ text: string; error?: boolean }>({ text: "" });
  const csvInput = useRef<HTMLInputElement>(null);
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

  const pickImage = (id: number) => { imgTarget.current = id; imgInput.current?.click(); };
  const grid = useRef<AgGridReact<Word>>(null);

  /** Export the rows currently shown (search + sort applied) in the same format the importer reads. */
  function exportCsv() {
    const csv = grid.current?.api.getDataAsCsv({
      columnKeys: ["term", "meaning", "reading", "image"],
      processHeaderCallback: (p) => p.column.getColId(),
      processCellCallback: (p) => (p.column.getColId() === "image" ? (p.value ? new URL(p.value, location.href).href : "") : p.value),
    });
    if (!csv) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" })); // BOM so Excel reads UTF-8
    a.download = "words.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // Handlers only use stable setters/refs, so the column defs can be built once.
  const columns = useMemo<ColDef<Word>[]>(() => [
    { field: "term", headerName: "單字", flex: 1, minWidth: 110 },
    { field: "reading", headerName: "發音", flex: 1, minWidth: 100 },
    { field: "meaning", headerName: "意思", flex: 1, minWidth: 110 },
    {
      colId: "image", headerName: "圖片", width: 90, sortable: false, cellStyle: { display: "flex", alignItems: "center" },
      valueGetter: (p) => p.data?.image_url,
      cellRenderer: ({ data: w }: ICellRendererParams<Word>) => w && (
        <div className="flex items-center" title="點擊選圖（可替換），或把圖片拖到這裡"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); setImage(w.id, e.dataTransfer.files[0]); }}>
          {w.image_url ? (
            <span className="relative inline-block">
              <img src={w.image_url} alt="" className="size-9 cursor-pointer rounded-md object-cover" onClick={() => pickImage(w.id)} />
              <button aria-label="移除圖片" onClick={() => removeImage(w.id)}
                className="absolute -top-1.5 -right-1.5 rounded-full bg-destructive px-1 text-[10px] leading-4 text-white">✕</button>
            </span>
          ) : (
            <Button variant="outline" size="sm" aria-label="加入圖片" onClick={() => pickImage(w.id)}>＋</Button>
          )}
        </div>
      ),
    },
    {
      headerName: "", width: 64, sortable: false, cellStyle: { display: "flex", alignItems: "center" },
      cellRenderer: ({ data: w }: ICellRendererParams<Word>) => w && (
        <Button variant="ghost" size="sm" aria-label="刪除單字" onClick={() => removeWord(w.id)}>✕</Button>
      ),
    },
  ], []);

  return (
    <div className="space-y-4">
      <Card>
        <details className="group" open={store.get("practiceOpen") !== "0"}
          onToggle={(e) => store.set("practiceOpen", e.currentTarget.open ? "1" : "0")}>
          <summary className="flex cursor-pointer list-none items-center gap-2 px-6 select-none [&::-webkit-details-marker]:hidden">
            <span className="inline-block text-muted-foreground transition group-open:rotate-90">▶</span>
            <CardTitle>開始練習</CardTitle>
          </summary>
        <CardContent className="pt-4">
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
        </details>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center gap-3">
          <CardTitle>單字列表 <span className="text-sm font-normal text-muted-foreground">（共 {words.length} 個）</span></CardTitle>
          <span className="flex-1" />
          <Input type="search" placeholder="搜尋…" value={query} onChange={(e) => setQuery(e.target.value)} className="w-48" />
          <Button title={CSV_HELP} onClick={() => csvInput.current?.click()}>匯入 CSV</Button>
          <Button variant="outline" onClick={exportCsv} disabled={!words.length}>匯出 CSV</Button>
          <Button variant="destructive" onClick={clearAll}>全部刪除</Button>
        </CardHeader>
        {msg.text && <p className={`px-6 text-sm ${msg.error ? "text-destructive" : ""}`}>{msg.text}</p>}
        <CardContent className="h-[60vh]">
          <AgGridReact<Word>
            ref={grid}
            theme={gridTheme}
            rowData={words}
            columnDefs={columns}
            getRowId={(p) => String(p.data.id)}
            enableCellTextSelection
            ensureDomOrder
            quickFilterText={query}
            rowHeight={48}
            overlayNoRowsTemplate="還沒有單字，先匯入 CSV 吧！"
          />
        </CardContent>
      </Card>

      <input ref={csvInput} type="file" accept=".csv,text/csv" hidden
        onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={imgInput} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden
        onChange={(e) => { setImage(imgTarget.current!, e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
