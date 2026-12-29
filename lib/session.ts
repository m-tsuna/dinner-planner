// 夕飯を決めている途中の値（選んだ食材・出た案）の決まり
import { AVOID_DAYS } from "./config.ts";
import { addDays } from "./dates.ts";
import type { AppData, Session } from "./types.ts";

/** 途中の値を取り出す。最初に出る日が変わっていたら（次の日の夜になったら）、新しく始める */
export function currentSession(saved: Session | null, baseDate: string): Session {
  if (saved?.baseDate === baseDate) return saved;
  return { baseDate, date: baseDate, protein: null, vegetables: [], suggestions: [], shown: [] };
}

/** 日や食材を変えたら、前の条件で出した案は消す */
export function changeSession(s: Session, change: Partial<Pick<Session, "date" | "protein" | "vegetables">>): Session {
  return { ...s, ...change, suggestions: [], shown: [] };
}

/** 対象の日の前後14日に決めた料理（その日の分は除く） */
export function recentDishes(decisions: AppData["decisions"], date: string): string[] {
  const from = addDays(date, -AVOID_DAYS);
  const to = addDays(date, AVOID_DAYS);
  return Object.entries(decisions).filter(([d]) => d >= from && d <= to && d !== date).sort().map(([, v]) => v.name);
}
