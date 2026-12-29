// 日付の計算。日付は "YYYY-MM-DD" の文字で持ち、日本時間で数える
import { NIGHT_ENDS_HOUR } from "./config.ts";

export const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const DAY_MS = 86_400_000;
const JST_MS = 9 * 3_600_000;

export function toYmd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** 本当にある日か（2月30日などを弾く） */
export function isValidYmd(s: unknown): s is string {
  if (typeof s !== "string" || !/^(19|20|21)\d\d-\d\d-\d\d$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function addDays(ymd: string, n: number): string {
  return new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

export function weekdayOf(ymd: string): string {
  return WEEKDAYS[new Date(`${ymd}T00:00:00Z`).getUTCDay()];
}

/** 「1月6日（水）」 */
export function formatYmd(ymd: string): string {
  const [, m, d] = ymd.split("-").map(Number);
  return `${m}月${d}日（${weekdayOf(ymd)}）`;
}

/** 日本時間の今日 */
export function todayYmd(now: Date = new Date()): string {
  return new Date(now.getTime() + JST_MS).toISOString().slice(0, 10);
}

/**
 * 夕飯を決める日。ふつうは明日。
 * 夜0時〜4時は「前の日の夜」の続きなので、もう始まっている今日を返す
 */
export function dinnerDate(now: Date = new Date()): string {
  const hour = new Date(now.getTime() + JST_MS).getUTCHours();
  const today = todayYmd(now);
  return hour < NIGHT_ENDS_HOUR ? today : addDays(today, 1);
}
