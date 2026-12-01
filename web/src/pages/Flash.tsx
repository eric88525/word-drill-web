import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api, label, type Word } from "@/lib/api";

const ROUND = 20;

export default function Flash() {
  const [cards, setCards] = useState<Word[] | null>(null);
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [forgot, setForgot] = useState<Word[]>([]);
  const [error, setError] = useState("");

  const start = () => {
    setI(0); setForgot([]); setRevealed(false);
    api.pick(ROUND).then(setCards).catch((e) => setError("無法載入單字：" + e.message)); // weighted: often-missed words come up more
  };
  useEffect(start, []);

  const card = cards?.[i];
  const grade = (ok: boolean) => {
    if (!revealed || !card) return;
    api.result(card.id, ok);
    if (!ok) setForgot((f) => [...f, card]);
    setI((n) => n + 1);
    setRevealed(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input, [role=combobox], [role=listbox]")) return;
      if (e.code === "Space") { e.preventDefault(); setRevealed(true); }
      if (e.code === "ArrowRight") grade(true);
      if (e.code === "ArrowLeft") grade(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (error) return <Card className="mx-auto max-w-lg"><CardContent>{error}</CardContent></Card>;
  if (!cards) return null;
  if (!cards.length) return <Card className="mx-auto max-w-lg"><CardContent>還沒有單字，<a className="underline" href="#/">先去匯入 CSV</a>。</CardContent></Card>;

  if (!card) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <CardContent className="space-y-3">
          <h2 className="text-2xl font-bold">這輪結束！</h2>
          <p>記得 {cards.length - forgot.length} / {cards.length} 個{forgot.length ? "，這些再多看幾眼：" : "，全部都記得！"}</p>
          {forgot.length > 0 && <ul className="inline-block list-disc pl-5 text-left">{forgot.map((w) => <li key={w.id}>{label(w)} — {w.meaning}</li>)}</ul>}
          <div className="flex justify-center gap-2">
            <Button onClick={start}>再來一輪</Button>
            <Button variant="outline" render={<a href="#/stats" />}>看統計</Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mx-auto mt-6 max-w-lg text-center">
      <CardContent className="flex flex-col items-center gap-4">
        <div className="text-sm text-muted-foreground">{i + 1} / {cards.length}</div>
        {card.image_url && <img src={card.image_url} alt="" className="max-h-52 max-w-full rounded-lg object-contain" />}
        <div className="text-3xl font-bold">{card.meaning}</div>
        {revealed ? (
          <>
            <div className="text-4xl text-primary">{label(card)}</div>
            <div className="flex gap-2">
              <Button variant="destructive" onClick={() => grade(false)}>✗ 忘了（←）</Button>
              <Button onClick={() => grade(true)}>✓ 記得（→）</Button>
            </div>
          </>
        ) : (
          <Button onClick={() => setRevealed(true)}>想好了，看答案（空白鍵）</Button>
        )}
      </CardContent>
    </Card>
  );
}
