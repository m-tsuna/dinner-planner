"use client";

// 明日の夕飯（毎晩使う画面）：給食を見る → 食材を選ぶ → 案を見る → 決める
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FoodPicker } from "@/components/food-picker";
import { DishIllust } from "@/components/illust/dishes";
import { LoginBox } from "@/components/login-box";
import { BTN_MAIN, BTN_SUB, Card, ErrorNote, PageHeader } from "@/components/ui";
import { useAppData, useDinnerDate } from "@/components/use-app-data";
import { INSTAGRAM_SEARCH_URL, PROTEINS, SEARCH_SUFFIX, SHOW_COUNT, VEGETABLES } from "@/lib/config";
import { addDays, dinnerDate, formatYmd } from "@/lib/dates";
import { sameAsLunch } from "@/lib/protein";
import { buildRequest, changeSession, currentSession } from "@/lib/session";
import { getData, update } from "@/lib/storage";
import { allergyNames } from "@/lib/allergy";
import type { Session, Suggestion } from "@/lib/types";

const OFFLINE = "インターネットにつながりませんでした → 電波を確かめて、もう一度押してください（選んだ食材は残っています）";
const CHANGED = "待っている間に条件が変わったので、案を出しませんでした → もう一度押してください";
const TIMEOUT_MS = 65_000;

/** 待っている間の文。何秒たったかで変える */
function waitingText(sec: number): string {
  if (sec < 4) return "給食とかぶらない料理を考えています…";
  if (sec < 12) return "アレルギーと材料を確かめています…";
  return `AI が混んでいるようです。もう少し待ってください…（${sec}秒）`;
}

export function DinnerView() {
  const { data, saveError } = useAppData();
  const baseDate = useDinnerDate();
  const s = currentSession(data.session, baseDate);
  const { date } = s;
  const lunch = data.lunches[date] ?? null;
  const hasMonth = Object.keys(data.lunches).some((d) => d.slice(0, 7) === date.slice(0, 7));
  const decided = data.decisions[date];

  const [waiting, setWaiting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [needLogin, setNeedLogin] = useState(false);
  const [copied, setCopied] = useState<{ name: string; ok: boolean } | null>(null);
  /** いま待っている問い合わせ。食材や日を変えたら、前の返事は使わない */
  const asking = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [waiting]);

  const save = (next: Session) => update(() => ({ session: next }));
  function change(c: Parameters<typeof changeSession>[1]) {
    asking.current?.abort();
    asking.current = null;
    setWaiting(false);
    setError("");
    setCopied(null);
    save(changeSession(s, c));
  }
  const toggleVeg = (v: string) => change({ vegetables: s.vegetables.includes(v) ? s.vegetables.filter((x) => x !== v) : [...s.vegetables, v] });

  function ask() {
    // 合言葉を確かめたあとに呼ばれることもあるので、画面の値ではなく、いま保存されている値を使う
    const body = buildRequest(getData(), dinnerDate());
    if (!body || asking.current) return;
    const sent = JSON.stringify(body);
    const ctrl = new AbortController();
    asking.current = ctrl;
    const timer = setTimeout(() => ctrl.abort("timeout"), TIMEOUT_MS);
    setWaiting(true);
    setSeconds(0);
    setError("");
    setNeedLogin(false);
    setCopied(null);
    fetch("/api/suggest", { method: "POST", headers: { "content-type": "application/json" }, body: sent, signal: ctrl.signal })
      .then(async (res) => {
        const r = (await res.json().catch(() => null)) as { suggestions?: Suggestion[]; message?: string; login?: boolean } | null;
        if (asking.current !== ctrl) return;
        // 待っている間に、別の画面でアレルギーや献立表を変えていたら、前の条件の案は使わない
        if (JSON.stringify(buildRequest(getData(), dinnerDate())) !== sent) setError(CHANGED);
        else if (res.ok && r?.suggestions) {
          const list = r.suggestions;
          update((now) => {
            const cur = currentSession(now.session, dinnerDate());
            return { session: { ...cur, suggestions: list, shown: [...cur.shown, ...list.map((x) => x.name)] } };
          });
        } else if (r?.login) setNeedLogin(true);
        else setError(r?.message ?? "うまくいきませんでした → 少し待って、もう一度押してください");
      })
      .catch(() => {
        if (asking.current !== ctrl) return;
        setError(ctrl.signal.aborted ? "時間がかかりすぎたので止めました → もう一度押してください" : OFFLINE);
      })
      .finally(() => {
        clearTimeout(timer);
        if (asking.current !== ctrl) return;
        asking.current = null;
        setWaiting(false);
      });
  }

  // コピーは「押したその場」でしか許されないので、await のあとでは呼ばない。インスタはリンク（target=_blank）で開く
  function copyWords(name: string) {
    const words = `${name} ${SEARCH_SUFFIX}`;
    if (!navigator.clipboard?.writeText) return setCopied({ name, ok: false });
    navigator.clipboard.writeText(words).then(() => setCopied({ name, ok: true }), () => setCopied({ name, ok: false }));
  }

  const decide = (d: Suggestion) => {
    update((now) => ({ decisions: { ...now.decisions, [date]: { name: d.name, protein: s.protein ?? "" } } }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const undo = () => {
    const rest = { ...getData().decisions };
    delete rest[date];
    update(() => ({ decisions: rest }));
  };
  /** 解凍の知らせ。前の夜がもう過ぎている日には出さない */
  const thaw = date < baseDate ? "" : date === baseDate ? "今夜、" : `${formatYmd(addDays(date, -1))}の夜に、`;

  return (
    <>
      <PageHeader title="あしたの夕飯" sub="給食とかぶらない一品を" />
      <main className="space-y-4 px-4">
        <div className="flex items-center justify-between">
          <button type="button" aria-label="前の日" onClick={() => change({ date: addDays(date, -1) })} className="h-12 w-12 rounded-full bg-white text-xl shadow-sm">‹</button>
          <h2 className="text-center text-xl font-bold">
            {formatYmd(date)}の夕飯
            {date !== baseDate && <button type="button" onClick={() => change({ date: baseDate })} className="mx-auto block min-h-11 px-3 text-sm text-terra-deep underline">{formatYmd(baseDate)}に戻す</button>}
          </h2>
          <button type="button" aria-label="次の日" onClick={() => change({ date: addDays(date, 1) })} className="h-12 w-12 rounded-full bg-white text-xl shadow-sm">›</button>
        </div>

        {saveError && <ErrorNote>{saveError}</ErrorNote>}

        {decided && (
          <Card className="space-y-3 border-2 border-terra text-center" >
            <p className="text-sm font-bold text-sub">決まりました</p>
            <p className="text-2xl font-bold">{decided.name}</p>
            {decided.protein && <p className="rounded-2xl bg-mustard-soft px-3 py-3 text-lg font-bold">{thaw ? `${thaw}${decided.protein}を冷蔵庫へ` : `使う食材：${decided.protein}`}</p>}
            <SearchLink name={decided.name} onCopy={copyWords} copied={copied} />
            <button type="button" onClick={undo} className="min-h-11 px-4 text-sm font-bold text-terra-deep underline">元に戻す（選び直す）</button>
          </Card>
        )}

        <Card>
          <h3 className="mb-2 text-sm font-bold text-sub">この日の給食</h3>
          {lunch ? (
            <dl className="space-y-1">
              {[["主菜", lunch.main], ["副菜", lunch.sides.join("、")], ["汁物", lunch.soup]].filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="flex items-baseline gap-3">
                  <dt className="shrink-0 rounded-full bg-leaf-soft px-2 text-xs font-bold text-leaf-deep">{k}</dt>
                  <dd className={k === "主菜" ? "text-lg font-bold" : "text-[15px]"}>{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="font-bold">給食なし</p>
          )}
          {!hasMonth && (
            <Link href="/menu" className="mt-2 flex min-h-11 items-center text-sm font-bold text-terra-deep underline">
              {Number(date.slice(5, 7))}月の献立表がまだありません → 読み込む
            </Link>
          )}
        </Card>

        {!decided && (
          <>
            <Card className="space-y-4">
              <div>
                <h3 className="mb-2 font-bold">メインの食材（1つ）</h3>
                <FoodPicker
                  label="メインの食材"
                  base={PROTEINS}
                  custom={data.customProteins}
                  selected={s.protein ? [s.protein] : []}
                  mark={(f) => sameAsLunch(f, lunch)}
                  onToggle={(f) => change({ protein: s.protein === f ? null : f })}
                  onAdd={(f) => {
                    if (![...PROTEINS, ...data.customProteins].includes(f)) update((n) => ({ customProteins: [...n.customProteins, f] }));
                    change({ protein: f });
                  }}
                  onRemove={(f) => {
                    update((n) => ({ customProteins: n.customProteins.filter((x) => x !== f) }));
                    if (s.protein === f) change({ protein: null });
                  }}
                />
              </div>
              <div className="border-t border-line pt-4">
                <h3 className="mb-2 font-bold">使いたい野菜 <span className="text-sm font-medium text-sub">（なくてもよい）</span></h3>
                <FoodPicker
                  label="使いたい野菜"
                  base={VEGETABLES}
                  custom={data.customVegetables}
                  selected={s.vegetables}
                  onToggle={toggleVeg}
                  onAdd={(f) => {
                    if (![...VEGETABLES, ...data.customVegetables].includes(f)) update((n) => ({ customVegetables: [...n.customVegetables, f] }));
                    if (!s.vegetables.includes(f)) toggleVeg(f);
                  }}
                  onRemove={(f) => {
                    update((n) => ({ customVegetables: n.customVegetables.filter((x) => x !== f) }));
                    if (s.vegetables.includes(f)) toggleVeg(f);
                  }}
                />
              </div>
              {s.suggestions.length === 0 && (
                <button type="button" disabled={!s.protein || waiting} onClick={ask} className={`${BTN_MAIN} w-full text-lg`}>
                  {waiting ? "考えています…" : s.protein ? "献立を考える" : "メインの食材を選んでください"}
                </button>
              )}
            </Card>

            {s.suggestions.length > 0 && !waiting && (
              <section aria-label="夕飯の案" className="space-y-3">
                <h3 className="px-1 text-lg font-bold">{s.protein}の案</h3>
                {s.suggestions.length < SHOW_COUNT && <p className="px-1 text-sm">条件に合う案が{s.suggestions.length}つだけでした（アレルギーや材料が合わない案は外しています）</p>}
                {s.suggestions.map((d) => (
                  <Card key={d.name} className="space-y-3">
                    <div className="flex items-center gap-3">
                      <DishIllust kind={d.kind} className="h-20 w-20 shrink-0" />
                      <div>
                        <h4 className="text-lg leading-snug font-bold">{d.name}</h4>
                        <p className="mt-1 text-sm">{d.note}</p>
                      </div>
                    </div>
                    <p className="text-sm text-sub">材料：{d.ingredients.join("、")}</p>
                    <SearchLink name={d.name} onCopy={copyWords} copied={copied} />
                    <button type="button" onClick={() => decide(d)} className={`${BTN_MAIN} w-full`}>これにする</button>
                  </Card>
                ))}
                {allergyNames(data.settings).length > 0 && <p className="px-1 text-sm font-bold">アレルギーは、作る前に必ず自分でも確かめてください</p>}
                <button type="button" onClick={ask} className={`${BTN_SUB} w-full`}>別の案を出す</button>
              </section>
            )}
            {waiting && <p role="status" className="rounded-3xl bg-mustard-soft px-4 py-5 text-center font-bold">{waitingText(seconds)}</p>}
            {error && <ErrorNote>{error}</ErrorNote>}
            {needLogin && <LoginBox onDone={ask} />}
          </>
        )}
      </main>
    </>
  );
}

function SearchLink({ name, onCopy, copied }: { name: string; onCopy: (name: string) => void; copied: { name: string; ok: boolean } | null }) {
  const mine = copied?.name === name ? copied : null;
  return (
    <div>
      <a href={INSTAGRAM_SEARCH_URL} target="_blank" rel="noopener noreferrer" onClick={() => onCopy(name)} className={`${BTN_SUB} flex w-full items-center justify-center`}>
        インスタで探す
      </a>
      {mine?.ok && <p role="status" className="mt-2 text-center text-sm font-bold">「{name} {SEARCH_SUFFIX}」をコピーしました。インスタの検索欄に貼り付けてください</p>}
      {mine && !mine.ok && (
        <p role="alert" className="mt-2 text-center text-sm">
          コピーできませんでした → 下の文字を長押しでコピーしてください
          <span className="mt-1 block rounded-xl bg-paper p-2 text-base font-bold select-all">{name} {SEARCH_SUFFIX}</span>
        </p>
      )}
    </div>
  );
}
