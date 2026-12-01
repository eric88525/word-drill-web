import { useEffect, useRef, useState, type FormEvent } from "react";
import { Picker } from "@/components/Picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createShooter, MAX_LIVES, type Hud } from "@/game/shooter";
import { api, label, store, type Word } from "@/lib/api";

const SPEEDS = { 1: "★ 最快", 2: "★★ 快", 3: "★★★ 普通", 4: "★★★★ 慢", 5: "★★★★★ 最慢" };
type Overlay = { title: string; body?: string; missed?: Word[]; button?: string } | null;

export default function Shooter({ typing = false }: { typing?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const answer = useRef<HTMLInputElement>(null);
  const game = useRef<ReturnType<typeof createShooter>>(null);
  const [speed, setSpeed] = useState(() => store.get("shooterSpeed") || "3");
  const speedRef = useRef(speed);
  const [hud, setHud] = useState<Hud>({ score: 0, lives: MAX_LIVES, level: 1 });
  const [question, setQuestion] = useState<Word | null>(null);
  const [overlay, setOverlay] = useState<Overlay>({
    title: typing ? "⌨ 打字防衛" : "🚀 戰鬥機模式",
    body: typing
      ? "隕石上寫著單字，在下方輸入它的中文意思就能擊落！意思有好幾個（像「高的；貴的」）時，打其中一個就可以。隕石落地會損失一條命。"
      : "下方會出現一個意思，擊落寫著對應單字的隕石！打錯或讓正確隕石落地會損失一條命。",
    button: "開始（空白鍵）",
  });

  useEffect(() => {
    let g: ReturnType<typeof createShooter> | undefined;
    api.words().then((allWords) => {
      if (allWords.length < 4) return setOverlay({ title: "單字不夠", body: `至少需要 4 個單字才能玩（目前 ${allWords.length} 個），請先到單字庫匯入 CSV。` });
      g = game.current = createShooter(canvas.current!, {
        typing,
        allWords,
        speed: () => speedRef.current,
        onHud: setHud,
        onQuestion: setQuestion,
        onOver: (h, missed) => {
          answer.current?.blur(); // so Space restarts instead of typing a space
          setOverlay({ title: "Game Over", body: `分數：${h.score}　等級：${h.level}`, missed, button: "再玩一次（空白鍵）" });
        },
        onPauseChange: (p) => setOverlay(p ? { title: "暫停", body: "按 P 繼續" } : null),
        onStart: () => setOverlay(null),
      });
    }).catch((e) => setOverlay({ title: "無法載入單字", body: e.message }));
    return () => g?.destroy();
  }, [typing]);

  useEffect(() => { if (!overlay && typing) answer.current?.focus(); }, [overlay, typing]);

  function onType(e: FormEvent<HTMLInputElement>) {
    if ((e.nativeEvent as InputEvent).isComposing) return; // wait until the IME commits the text
    if (game.current?.typeAnswer(e.currentTarget.value)) e.currentTarget.value = "";
  }

  return (
    <div className="mx-auto max-w-3xl space-y-2">
      <div className="flex w-fit max-w-full flex-wrap gap-4 rounded-full bg-black/40 px-4 py-1.5 font-bold text-white">
        <span>分數 {hud.score}</span>
        <span>生命 {"❤".repeat(Math.max(hud.lives, 0)) + "♡".repeat(MAX_LIVES - Math.max(hud.lives, 0))}</span>
        <span>等級 {hud.level}</span>
        <span className="font-normal opacity-80">{typing ? "輸入中文意思擊落隕石 · Enter 清空" : "← → 移動 · 空白鍵 發射 · P 暫停"}</span>
      </div>

      <div className="relative">
        <canvas ref={canvas} width={800} height={560}
          className="mx-auto block max-h-[calc(100vh-230px)] w-full rounded-2xl bg-black/35 object-contain" />
        {overlay && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-black/60 p-4 text-center text-white">
            <h2 className="text-2xl font-bold">{overlay.title}</h2>
            {overlay.body && <p className="max-w-md">{overlay.body}</p>}
            {!!overlay.missed?.length && (
              <div>需要再複習的單字：
                <ul className="max-h-48 list-disc overflow-auto pl-5 text-left">{overlay.missed.map((w) => <li key={w.id}>{label(w)} — {w.meaning}</li>)}</ul>
              </div>
            )}
            {overlay.button && (
              <>
                <Picker label="速度" value={speed} options={SPEEDS}
                  onChange={(v) => { setSpeed(v); speedRef.current = v; store.set("shooterSpeed", v); }} />
                <Button onClick={(e) => { e.currentTarget.blur(); game.current?.start(); }}>{overlay.button}</Button>
              </>
            )}
          </div>
        )}
      </div>

      {typing ? (
        <Input ref={answer} placeholder="輸入中文意思…" autoComplete="off" aria-label="輸入中文意思"
          className="h-12 bg-background/90 text-center text-xl"
          onInput={onType}
          onCompositionEnd={(e) => { if (game.current?.typeAnswer(e.currentTarget.value)) e.currentTarget.value = ""; }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.value = ""; }} />
      ) : (
        <div className="flex items-center justify-center gap-3 rounded-xl bg-card/90 p-2.5 text-2xl font-bold text-card-foreground">
          {question?.image_url && <img src={question.image_url} alt="" className="h-16 max-w-24 rounded-lg object-contain" />}
          <span>{question?.meaning ?? " "}</span>
        </div>
      )}
    </div>
  );
}
