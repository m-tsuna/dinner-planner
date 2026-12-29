// 設定値（ここを変えると、アプリの動きが変わる）
import type { Settings } from "./types.ts";

/** 最初から並べる食材のボタン */
export const PROTEINS = ["鶏もも", "鶏ひき", "手羽元", "豚こま", "豚ひき", "鮭"];
export const VEGETABLES = ["小松菜", "トマト", "ほうれん草", "大根", "にんじん", "玉ねぎ", "ブロッコリー", "キャベツ"];

/** この時刻（時）までは「前の日の夜」として扱う */
export const NIGHT_ENDS_HOUR = 4;
/** 何日前までに作った料理を避けるか */
export const AVOID_DAYS = 14;
/** 決めた夕飯を残しておく日数 */
export const KEEP_DECISION_DAYS = 60;
/** 1回に見せる案の数と、AI に頼む数（確かめて捨てる分を見込んで多めに頼む） */
export const SHOW_COUNT = 3;
export const ASK_COUNT = 6;

export const DEFAULT_SETTINGS: Settings = { people: 3, childAge: 3, allergens: [], otherAllergens: "", dislikes: "" };

/** インスタの検索。言葉はアプリに渡らないので、コピーして本人が貼り付ける */
export const INSTAGRAM_SEARCH_URL = "https://www.instagram.com/explore/search/";
export const SEARCH_SUFFIX = "保育園";

/** 食材・メモなどの文字数と個数の上限（長すぎる文を AI に送らないため） */
export const MAX_NAME = 30;
export const MAX_NOTE = 100;
export const MAX_ITEMS = 60;
