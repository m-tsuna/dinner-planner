"use client";

import { useState } from "react";
import { FoodIllust } from "./illust/foods";
import { BTN_SUB, INPUT } from "./ui";
import { MAX_NAME } from "@/lib/config";

type Props = {
  /** 最初からあるボタン */
  base: string[];
  /** 「＋」で足したボタン */
  custom: string[];
  selected: string[];
  mark?: (name: string) => boolean;
  onToggle: (name: string) => void;
  onAdd: (name: string) => void;
  onRemove: (name: string) => void;
  label: string;
};

export function FoodPicker({ base, custom, selected, mark, onToggle, onAdd, onRemove, label }: Props) {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const name = text.trim();
  const add = () => {
    if (!name) return;
    onAdd(name);
    setText("");
    setAdding(false);
  };
  return (
    <div>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {[...base, ...custom].map((f) => {
          const on = selected.includes(f);
          return (
            <button key={f} type="button" aria-pressed={on} onClick={() => onToggle(f)} className={`flex min-h-12 items-center gap-1.5 rounded-full border-2 py-1 pr-3.5 pl-2 text-[15px] font-bold shadow-sm transition ${on ? "border-terra bg-terra-soft text-terra-deep" : "border-line bg-white"}`}>
              <FoodIllust name={f} className="h-8 w-8 shrink-0" />
              <span className="text-left leading-tight">
                {f}
                {mark?.(f) && <span className="block w-fit rounded bg-mustard-soft px-1 text-[11px] text-ink">給食と同じ</span>}
              </span>
            </button>
          );
        })}
        <button type="button" aria-expanded={adding} aria-label={`${label}を足す`} onClick={() => setAdding(!adding)} className="min-h-12 min-w-12 rounded-full border-2 border-dashed border-terra bg-white text-xl font-bold text-terra-deep">
          ＋
        </button>
      </div>
      {adding && (
        <div className="mt-3 space-y-3 rounded-2xl bg-paper p-3">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
            <input aria-label="足す食材の名前" placeholder="例：ぶり" maxLength={MAX_NAME} value={text} onChange={(e) => setText(e.target.value)} className={INPUT} />
            <button type="submit" disabled={!name} className={`${BTN_SUB} shrink-0`}>足す</button>
          </form>
          {custom.length > 0 && (
            <ul className="flex flex-wrap gap-2 text-sm">
              {custom.map((c) => (
                <li key={c}>
                  <button type="button" onClick={() => onRemove(c)} className="min-h-11 rounded-full border border-line bg-white px-3">{c} を消す ×</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
