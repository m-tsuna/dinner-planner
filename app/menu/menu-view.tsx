"use client";

// 献立表：PDF を読み込む → 確かめて直す → 保存（月に1回）
import Link from "next/link";
import { useState } from "react";
import { readPdf } from "@/components/read-pdf";
import { BTN_MAIN, BTN_SUB, Card, ErrorNote, INPUT, PageHeader } from "@/components/ui";
import { useAppData, useLeaveCount } from "@/components/use-app-data";
import { todayYmd, toYmd, weekdayOf } from "@/lib/dates";
import { mergeLunches, parseMenu, rowProblems, splitDishes, type MenuRow } from "@/lib/menu-pdf";
import { kindsOf } from "@/lib/protein";
import { clearSuggestions } from "@/lib/session";
import { update } from "@/lib/storage";
import { KIND_LABEL, KINDS } from "@/lib/types";

/** month が 0 のときは、PDF から月が読めなかった（本人に選んでもらう） */
type Draft = { year: number; month: number; rows: MenuRow[]; fromPdf: boolean };

export function MenuView() {
  const leave = useLeaveCount(); // 画面を離れたら、保存していない直しは消す
  return <MenuEditor key={leave} />;
}

function MenuEditor() {
  const { data, saveError } = useAppData();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const months = [...new Set(Object.keys(data.lunches).map((d) => d.slice(0, 7)))].sort().reverse();

  function choose(file: File | undefined) {
    if (!file) return;
    setReading(true);
    setError("");
    setSaved("");
    readPdf(file)
      .then((pages) => {
        const m = parseMenu(pages);
        if (!m.rows.length) {
          setError("献立表を読み取れませんでした → 園からもらった献立表の PDF か確かめて、選び直してください（写真や、紙をスキャンした PDF は読めません）");
          return;
        }
        setDraft({ year: m.year ?? Number(todayYmd().slice(0, 4)), month: m.month ?? 0, rows: m.rows, fromPdf: true });
        setOpen(null);
      })
      .catch(() => setError("PDF を開けませんでした → 献立表の PDF を選び直してください"))
      .finally(() => setReading(false));
  }

  function editSaved(ym: string) {
    const [year, month] = ym.split("-").map(Number);
    const rows = Object.entries(data.lunches)
      .filter(([d]) => d.startsWith(ym))
      .sort()
      .map(([d, l]) => ({ day: Number(d.slice(8)), weekday: weekdayOf(d), ...l }));
    setDraft({ year, month, rows, fromPdf: false });
    setOpen(null);
    setSaved("");
    setError("");
  }

  function save() {
    if (!draft) return;
    const { rows, year, month } = draft;
    if (!update((now) => ({ lunches: mergeLunches(now.lunches, rows, year, month), session: clearSuggestions(now.session) }))) return;
    setSaved(rows.length ? `${month}月の献立（${rows.length}日分）を保存しました` : `${month}月の献立を消しました`);
    setDraft(null);
    window.scrollTo({ top: 0 });
  }

  const edit = (n: number, c: Partial<MenuRow>) => draft && setDraft({ ...draft, rows: draft.rows.map((r, i) => (i === n ? { ...r, ...c } : r)) });
  const problems = draft?.month ? draft.rows.map((r) => rowProblems(r, draft.year, draft.month, draft.rows)) : (draft?.rows.map(() => []) ?? []);
  const badDays = problems.filter((p) => p.length).length;
  // ない日・重なった日があると正しく保存できないので、直してもらう。曜日の違いは保存を止めない
  const blocked = !!draft && (!draft.month || (draft.fromPdf && draft.rows.length === 0) || draft.rows.some((r) => !r.main.trim() || draft.rows.filter((x) => x.day === r.day).length > 1 || r.day > new Date(draft.year, draft.month, 0).getDate()));

  return (
    <>
      <PageHeader title="献立表" sub="月に1回、給食を登録する" />
      <main className="space-y-4 px-4">
        {saveError && <ErrorNote>{saveError}</ErrorNote>}
        {saved && (
          <Card className="space-y-3 text-center">
            <p role="status" className="font-bold">{saved}</p>
            <Link href="/" className={`${BTN_MAIN} flex items-center justify-center`}>夕飯を決める</Link>
          </Card>
        )}
        {!draft && (
          <>
            <Card className="space-y-3">
              <h2 className="font-bold">献立表の PDF を読み込む</h2>
              <p className="text-sm">読み取りは、この iPhone の中だけで行います。PDF は外に送りません。</p>
              <label className={`${BTN_MAIN} flex w-full items-center justify-center has-focus-visible:outline-2 ${reading ? "opacity-45" : ""}`}>
                {reading ? "読み取っています…" : "PDF を選ぶ"}
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={reading}
                  className="sr-only"
                  onChange={(e) => {
                    choose(e.target.files?.[0]);
                    e.target.value = ""; // 同じファイルをもう一度選べるように
                  }}
                />
              </label>
              {error && <ErrorNote>{error}</ErrorNote>}
            </Card>
            <Card>
              <h2 className="mb-2 font-bold">登録した献立</h2>
              {months.length === 0 && <p className="text-sm">まだありません</p>}
              <ul className="space-y-2">
                {months.map((m) => (
                  <li key={m} className="flex items-center justify-between">
                    <span>{Number(m.slice(0, 4))}年{Number(m.slice(5))}月（{Object.keys(data.lunches).filter((d) => d.startsWith(m)).length}日分）</span>
                    <button type="button" onClick={() => editSaved(m)} className={BTN_SUB}>見る・直す</button>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        )}

        {draft && (
          <>
            <Card className="space-y-3">
              <h2 className="text-lg font-bold">{draft.fromPdf ? "PDF と合っているか確かめてください" : "献立を直す"}</h2>
              {draft.fromPdf && (
                <div className="flex items-center gap-2">
                  <select aria-label="年" value={draft.year} onChange={(e) => setDraft({ ...draft, year: Number(e.target.value) })} className={INPUT}>
                    {[-1, 0, 1].map((n) => draft.year + n).map((y) => <option key={y} value={y}>{y}年</option>)}
                  </select>
                  <select aria-label="月" value={draft.month} onChange={(e) => setDraft({ ...draft, month: Number(e.target.value) })} className={INPUT}>
                    {!draft.month && <option value={0}>月を選ぶ</option>}
                    {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}月</option>)}
                  </select>
                </div>
              )}
              {!draft.month && <ErrorNote>何月の献立か読み取れませんでした → 年と月を選んでください</ErrorNote>}
              <p className="text-sm">{draft.rows.length}日分。違う所は、その日を押すと直せます。</p>
              {badDays > 0 && <ErrorNote>「確かめてください」の日が{badDays}日あります → 年月と、印の付いた日を見てください</ErrorNote>}
            </Card>
            <ul className="space-y-2">
              {draft.rows.map((r, n) => (
                <li key={n}>
                  <Card className={problems[n].length ? "border-2 border-terra" : ""}>
                    <button type="button" aria-expanded={open === n} onClick={() => setOpen(open === n ? null : n)} className="flex w-full items-start gap-3 text-left">
                      <span className="w-14 shrink-0 font-bold">{r.day}日<span className="-ml-1.5 block text-sm">（{r.weekday}）</span></span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{r.main || "（主菜なし）"}</span>
                        <span className="block text-sm">{[...r.sides, r.soup].filter(Boolean).join(" ／ ")}</span>
                        {problems[n].map((p) => <span key={p} className="block text-sm font-bold text-terra-deep">確かめてください：{p}</span>)}
                      </span>
                      <span aria-hidden className="text-sm text-terra-deep">{open === n ? "閉じる" : "直す"}</span>
                    </button>
                    {open === n && (
                      <div className="mt-3 space-y-3 border-t border-line pt-3 text-sm font-bold">
                        <label className="block">主菜<input value={r.main} maxLength={60} onChange={(e) => { const kinds = kindsOf(e.target.value); edit(n, { main: e.target.value, ...(kinds.length ? { kinds } : {}) }); }} className={INPUT} /></label>
                        <Sides value={r.sides} onChange={(sides) => edit(n, { sides })} />
                        <label className="block">汁物<input value={r.soup} maxLength={60} onChange={(e) => edit(n, { soup: e.target.value })} className={INPUT} /></label>
                        <div role="group" aria-label="主菜の種類">
                          主菜の種類（「給食と同じ」の印に使います）
                          <div className="mt-1 flex flex-wrap gap-2">
                            {KINDS.map((k) => (
                              <button key={k} type="button" aria-pressed={r.kinds.includes(k)} onClick={() => edit(n, { kinds: r.kinds.includes(k) ? r.kinds.filter((x) => x !== k) : [...r.kinds, k] })} className={`min-h-11 min-w-11 rounded-full border-2 px-3 ${r.kinds.includes(k) ? "border-terra bg-terra-soft text-terra-deep" : "border-line bg-white"}`}>
                                {KIND_LABEL[k]}
                              </button>
                            ))}
                          </div>
                        </div>
                        <button type="button" onClick={() => { setDraft({ ...draft, rows: draft.rows.filter((_, i) => i !== n) }); setOpen(null); }} className="min-h-11 text-terra-deep underline">この日を外す</button>
                      </div>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
            {draft.fromPdf && draft.month > 0 && months.includes(toYmd(draft.year, draft.month, 1).slice(0, 7)) && <p className="text-sm font-bold">{draft.month}月の献立はもう登録されています。保存すると入れ替わります</p>}
            <button type="button" disabled={blocked} onClick={save} className={`${BTN_MAIN} w-full text-lg`}>{!draft.month ? "月を選んでください" : blocked ? "印の付いた日を直してください" : draft.rows.length ? "この内容で保存する" : `${draft.month}月の献立を消す`}</button>
            <button type="button" onClick={() => setDraft(null)} className={`${BTN_SUB} w-full`}>やめる</button>
            {!draft.fromPdf && draft.rows.length > 0 && (
              <button type="button" onClick={() => setDraft({ ...draft, rows: [] })} className="min-h-11 w-full text-sm font-bold text-terra-deep underline">全部の日を外す（間違えて登録したとき）</button>
            )}
          </>
        )}
      </main>
    </>
  );
}

/** 副菜の欄。「、」を打っている途中で消えないよう、入れた文字はこの部品が持つ */
function Sides({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join("、"));
  return (
    <label className="block">
      副菜（2つ以上は「、」で区切る）
      <input
        value={text}
        maxLength={120}
        onChange={(e) => {
          setText(e.target.value);
          onChange(splitDishes(e.target.value));
        }}
        className={INPUT}
      />
    </label>
  );
}
