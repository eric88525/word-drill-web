import { useEffect, useState, type ReactNode } from "react";
import { Picker } from "@/components/Picker";
import { store } from "@/lib/api";
import Flash from "@/pages/Flash";
import Fruit from "@/pages/Fruit";
import Library from "@/pages/Library";
import Match from "@/pages/Match";
import Shooter from "@/pages/Shooter";
import Stats from "@/pages/Stats";

const THEMES = { forest: "森林", desert: "沙漠", space: "宇宙", ocean: "海洋", sakura: "櫻花", snow: "雪地" };

// Hash routes (#/match) so the backend needs no SPA fallback.
const ROUTES: Record<string, [string, () => ReactNode]> = {
  "": ["單字庫", () => <Library />],
  match: ["配對模式", () => <Match />],
  shooter: ["戰鬥機模式", () => <Shooter key="shoot" />],
  flash: ["閃卡", () => <Flash />],
  type: ["打字防衛", () => <Shooter key="type" typing />],
  fruit: ["水果店", () => <Fruit />],
  stats: ["學習統計", () => <Stats />],
};
const currentRoute = () => { const r = location.hash.replace(/^#\/?/, ""); return r in ROUTES ? r : ""; };

export default function App() {
  const [route, setRoute] = useState(currentRoute);
  const [theme, setTheme] = useState(() => store.get("theme") || "forest");

  useEffect(() => {
    const onHash = () => setRoute(currentRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    document.body.dataset.theme = theme;
    document.documentElement.classList.toggle("dark", theme === "space");
    store.set("theme", theme);
  }, [theme]);

  const [title, render] = ROUTES[route];
  useEffect(() => { document.title = `WordDrill - ${title}`; }, [title]);

  return (
    <>
      <header className="flex flex-wrap items-center gap-3 bg-black/30 px-4 py-3 text-white backdrop-blur-sm">
        <a href="#/" className="mr-2 text-lg font-bold">📚 WordDrill</a>
        <nav className="flex flex-wrap gap-1">
          {Object.entries(ROUTES).map(([r, [label]]) => (
            <a key={r} href={`#/${r}`}
              className={`rounded-md px-2.5 py-1.5 text-sm hover:bg-white/20 ${r === route ? "bg-white/20" : ""}`}>
              {label}
            </a>
          ))}
        </nav>
        <span className="flex-1" />
        <Picker label="主題" value={theme} options={THEMES} onChange={setTheme} />
      </header>
      <main className="mx-auto max-w-5xl p-4">{render()}</main>
    </>
  );
}
