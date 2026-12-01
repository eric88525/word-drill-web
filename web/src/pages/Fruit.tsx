import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api, label, shuffle, type Word } from "@/lib/api";
import { sfx } from "@/lib/sfx";
import { closest } from "@/lib/similar";

const ROUND = 20;
const FRUITS = ["🍎", "🍊", "🍋", "🍉", "🍇", "🍓", "🍑", "🍍", "🥝", "🍌", "🍒", "🥭", "🍐"];
type Round = { target: Word; options: Word[]; fruits: string[]; cut: number | null };

export default function Fruit() {
  const [all, setAll] = useState<Word[]>([]);
  const [cards, setCards] = useState<Word[] | null>(null);
  const [i, setI] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [right, setRight] = useState(0);
  const [streak, setStreak] = useState(0);
  const [missed, setMissed] = useState<Word[]>([]);
  const [error, setError] = useState("");

  const start = () => {
    setI(0); setRight(0); setStreak(0); setMissed([]);
    Promise.all([api.words(), api.pick(ROUND)]) // pick is weighted: often-missed words come up more
      .then(([words, picked]) => { setAll(words); setCards(picked); })
      .catch((e) => setError("無法載入單字：" + e.message));
  };
  useEffect(start, []);

  // Deal a new round: the target plus the word that looks most like it, on two different random fruits.
  useEffect(() => {
    const target = cards?.[i];
    const other = target && closest(target, all);
    setRound(target && other ? { target, options: shuffle([target, other]), fruits: shuffle([...FRUITS]).slice(0, 2), cut: null } : null);
  }, [cards, i, all]);

  function cut(idx: number) {
    if (!round || round.cut !== null) return;
    const ok = round.options[idx].id === round.target.id;
    setRound({ ...round, cut: idx });
    sfx.slice();
    ok ? sfx.match() : sfx.fail();
    api.result(round.target.id, ok);
    if (ok) { setRight((n) => n + 1); setStreak((n) => n + 1); }
    else { setStreak(0); setMissed((m) => [...m, round.target]); }
    setTimeout(() => setI((n) => n + 1), ok ? 700 : 1500); // a wrong cut stays up longer to show the answer
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input, [role=combobox], [role=listbox]")) return;
      if (e.code === "ArrowLeft") cut(0);
      if (e.code === "ArrowRight") cut(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (error) return <Card className="mx-auto max-w-lg"><CardContent>{error}</CardContent></Card>;
  if (!cards) return null;
  if (all.length < 2) return <Card className="mx-auto max-w-lg"><CardContent>至少需要 2 個單字才能玩，<a className="underline" href="#/">先去匯入 CSV</a>。</CardContent></Card>;

  if (i >= cards.length) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <CardContent className="space-y-3">
          <h2 className="text-2xl font-bold">🍉 打烊囉！</h2>
          <p>切對 {right} / {cards.length} 顆{missed.length ? "，這些再多看幾眼：" : "，全部切對！"}</p>
          {missed.length > 0 && <ul className="inline-block list-disc pl-5 text-left">{missed.map((w, k) => <li key={k}>{label(w)} — {w.meaning}</li>)}</ul>}
          <div className="flex justify-center gap-2">
            <Button onClick={start}>再來一輪</Button>
            <Button variant="outline" render={<a href="#/stats" />}>看統計</Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-2">
      <div className="flex w-fit gap-4 rounded-full bg-black/40 px-4 py-1.5 font-bold text-white">
        <span>{i + 1} / {cards.length}</span><span>✅ {right}</span><span>🔥 {streak}</span>
        <span className="font-normal opacity-80">切開正確的水果 · ← → 也可以選</span>
      </div>

      <div className="fruit-shop knife-cursor rounded-2xl shadow-lg">
        <div className="awning" />
        {round && (
          <>
            <div className="flex items-center justify-center gap-3 px-4 py-6 text-center">
              {round.target.image_url && <img src={round.target.image_url} alt="" className="h-20 max-w-28 rounded-lg object-contain" />}
              <span className="text-4xl font-bold text-stone-800">{round.target.meaning}</span>
            </div>
            <div className="counter flex justify-around px-6 pt-6 pb-8">
              {round.options.map((w, idx) => {
                const isCut = round.cut === idx, isAnswer = w.id === round.target.id;
                const wrongCut = isCut && !isAnswer, showAnswer = round.cut !== null && isAnswer && !isCut;
                return (
                  <button key={`${i}-${idx}`} onClick={() => cut(idx)} aria-label={`切 ${label(w)}`}
                    className={`fruit flex flex-col items-center gap-3 ${isCut ? "cut" : ""} ${showAnswer ? "answer" : ""}`}>
                    <span className="fruit-body">
                      <span className="half l">{round.fruits[idx]}</span>
                      <span className="half r">{round.fruits[idx]}</span>
                      <span className="slash" />
                    </span>
                    <span className={`sign ${wrongCut ? "wrong" : ""}`}>{label(w)}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
