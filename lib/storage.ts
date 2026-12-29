// 保存（その iPhone の中の localStorage だけ）
// 読み込んだデータを1つだけ持ち、変わったら画面に知らせる（useSyncExternalStore で使う）
import { ALLERGEN_NAMES } from "./allergy.ts";
import { DEFAULT_SETTINGS, KEEP_DECISION_DAYS, MAX_ITEMS, MAX_NAME, MAX_NOTE } from "./config.ts";
import { addDays, isValidYmd, todayYmd } from "./dates.ts";
import { readSuggestions } from "./suggest.ts";
import { KINDS, type AppData, type Decision, type Lunch, type Session, type Settings } from "./types.ts";

export const STORAGE_KEY = "dinner-planner:v1";
export const EMPTY_DATA: AppData = { lunches: {}, settings: DEFAULT_SETTINGS, decisions: {}, customProteins: [], customVegetables: [], session: null };

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
const strs = (v: unknown, max = MAX_NAME) =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.slice(0, max)))].slice(0, MAX_ITEMS) : [];
const int = (v: unknown, min: number, max: number, fallback: number) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : fallback);

export function readSettings(v: unknown): Settings {
  const o = obj(v);
  return {
    people: int(o.people, 1, 10, DEFAULT_SETTINGS.people),
    childAge: int(o.childAge, 1, 12, DEFAULT_SETTINGS.childAge),
    allergens: strs(o.allergens).filter((a) => ALLERGEN_NAMES.includes(a)),
    otherAllergens: str(o.otherAllergens, MAX_NOTE),
    dislikes: str(o.dislikes, MAX_NOTE),
  };
}

export function readLunch(v: unknown): Lunch | null {
  const o = obj(v);
  const lunch = { main: str(o.main, 60), sides: strs(o.sides, 60), soup: str(o.soup, 60), kinds: KINDS.filter((k) => Array.isArray(o.kinds) && o.kinds.includes(k)) };
  return lunch.main || lunch.soup || lunch.sides.length ? lunch : null;
}

/** 保存されていた中身を確かめて取り出す。壊れた項目は、その項目だけ外す */
export function sanitize(raw: unknown, today = todayYmd()): AppData {
  const o = obj(raw);
  const lunches: AppData["lunches"] = {};
  for (const [d, v] of Object.entries(obj(o.lunches))) {
    const lunch = readLunch(v);
    if (isValidYmd(d) && lunch) lunches[d] = lunch;
  }
  const decisions: Record<string, Decision> = {};
  const oldest = addDays(today, -KEEP_DECISION_DAYS);
  for (const [d, v] of Object.entries(obj(o.decisions))) {
    const name = str(obj(v).name, 40);
    if (isValidYmd(d) && d >= oldest && name) decisions[d] = { name, protein: str(obj(v).protein, MAX_NAME) };
  }
  const s = obj(o.session);
  let session: Session | null = null;
  if (isValidYmd(s.baseDate) && isValidYmd(s.date)) {
    session = {
      baseDate: s.baseDate,
      date: s.date,
      protein: str(s.protein, MAX_NAME) || null,
      vegetables: strs(s.vegetables),
      suggestions: readSuggestions({ dishes: s.suggestions }),
      shown: Array.isArray(s.shown) ? strs(s.shown.slice(-MAX_ITEMS), 40) : [], // 多いときは新しい方を残す
    };
  }
  return { lunches, decisions, session, settings: readSettings(o.settings), customProteins: strs(o.customProteins), customVegetables: strs(o.customVegetables) };
}

let current: AppData | null = null;
let saveError: string | null = null;
const listeners = new Set<() => void>();

function readStorage(): AppData {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    return text ? sanitize(JSON.parse(text)) : EMPTY_DATA;
  } catch {
    return EMPTY_DATA;
  }
}

/** 今のデータ（ブラウザの中でだけ呼ぶ） */
export function getData(): AppData {
  current ??= readStorage();
  return current;
}
export const getSaveError = () => saveError;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // ほかのタブで書き換えられたら読み直す
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY && e.key !== null) return;
    current = readStorage();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** 今のデータの一部を書き換えて保存する。保存できなければ false（画面の値も変えない） */
export function update(change: (now: AppData) => Partial<AppData>): boolean {
  const now = getData();
  const next = { ...now, ...change(now) };
  let ok = true;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    saveError = null;
    current = next;
  } catch {
    saveError = "保存できませんでした → iPhone の空き容量を確かめるか、プライベートブラウズをやめて開き直してください";
    ok = false;
  }
  listeners.forEach((l) => l());
  return ok;
}
