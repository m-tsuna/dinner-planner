// 食材・料理の名前から、タンパク質の種類（鶏・豚・魚など）を見分ける
import { normalizeFood } from "./food-name.ts";
import type { Kind } from "./types.ts";

const PATTERNS: [Kind, RegExp][] = [
  ["chicken", /鶏|とり(肉|もも|むね|ひき)|チキン|ささみ|手羽|つくね/],
  ["pork", /豚|ポーク|ベーコン|ハム|ウインナー|ウィンナー|ソーセージ|とんかつ|トンカツ|合(い)?(挽|びき|ひき)/],
  ["beef", /牛(?!乳|蒡)|ビーフ|合(い)?(挽|びき|ひき)/],
  ["fish", /鮭|さけ|サケ|サーモン|鯖|さば|サバ|ぶり|ブリ|鰤|鰆|さわら|鱈|たら(?!こ)|タラ(?!コ)|かじき|カジキ|めかじき|鰯|いわし|イワシ|鯵|あじ(?!付|つけ)|アジ(?!ア)|鰈|かれい|カレイ|さんま|秋刀魚|鯛|まぐろ|マグロ|ツナ|かつお(?!節)|カツオ|赤魚|ホキ|メルルーサ|シイラ|白身魚|魚/],
  ["egg", /卵|玉子|たまご|オムレツ|オムライス/],
  ["soy", /豆腐|大豆|ビーンズ|納豆|厚揚げ|高野豆腐/],
];
const MEAT_OR_FISH: Kind[] = ["chicken", "pork", "beef", "fish"];

export function kindsOf(text: string): Kind[] {
  // だしに使う花かつお、かつお節、鶏がらスープは、おかずの種類に数えない
  const t = text.normalize("NFKC").replace(/鶏卵/g, "卵").replace(/シーチキン/g, "ツナ").replace(/(かつお|カツオ|鰹|煮干し?|いりこ)の?\(?(だし|出汁|節)(用)?(\([^)]*\)|\))?/g, "").replace(/花かつお|かつお節|鰹節|鶏(ガラ|がら)[^,、]*/g, "");
  return PATTERNS.filter(([, re]) => re.test(t)).map(([k]) => k);
}

/**
 * 給食の主菜の種類。料理名で決め、名前に肉や魚が無いときは、材料の欄で最初に出てくる肉か魚を足す。
 * 材料の欄はおやつの分も混ざっているが、昼食のものが先に書かれている
 */
export function lunchKinds(main: string, ingredients: string[]): Kind[] {
  const kinds = kindsOf(main);
  if (kinds.some((k) => MEAT_OR_FISH.includes(k))) return kinds;
  for (const i of ingredients) {
    // 「かつお節・さば節」「煮干しだしの素（いわし）」のような、だしの材料の魚は数えない
    const stock = /だし|ダシ|出汁|節|煮干/.test(i);
    const found = kindsOf(i).filter((k) => MEAT_OR_FISH.includes(k) && !(stock && k === "fish"));
    if (found.length) return [...kinds, ...found];
  }
  return kinds;
}

/** 選んだ食材が、給食の主菜と同じ種類か */
export function sameAsLunch(food: string, lunch: { kinds: Kind[] } | null | undefined): boolean {
  return !!lunch && kindsOf(food).some((k) => lunch.kinds.includes(k));
}

const GROUND = /ひき|びき|挽|ミンチ/;
/** 書き方の違う同じ食材（ひらがなとカタカナの違いは normalizeFood がそろえる） */
const SAME_FOOD = [["エビ", "海老"], ["イカ", "烏賊"], ["タコ", "蛸"], ["ホタテ", "帆立"], ["カキ", "牡蠣"], ["アサリ", "浅利"], ["ハンペン", "半平"]];
const WING = /手羽/;
const PROCESSED = /ベーコン|ハム|ウインナー|ウィンナー|ソーセージ/;

/** 案の材料に、選んだタンパク質が本当に入っているか */
export function usesProtein(protein: string, ingredients: string[]): boolean {
  const kinds = kindsOf(protein);
  const p = protein.normalize("NFKC");
  const key = normalizeFood(protein);
  const words = SAME_FOOD.find((g) => g.some((w) => key.includes(w))) ?? [key];
  return ingredients.some((raw) => {
    const i = raw.normalize("NFKC");
    if (words.some((w) => normalizeFood(i).includes(w))) return true;
    if (!kinds.length || !kindsOf(i).some((k) => kinds.includes(k))) return false;
    if (kinds.includes("fish")) return FISH_SAME.some((re) => re.test(p) && re.test(i));
    // ひき肉と切った肉、手羽元ともも肉、豚こまとベーコンなどを、同じものとして数えない
    return PROCESSED.test(p) === PROCESSED.test(i) && GROUND.test(p) === GROUND.test(i) && WING.test(p) === WING.test(i);
  });
}
const FISH_SAME = [/鮭|さけ|サケ|サーモン/, /鯖|さば|サバ/, /ぶり|ブリ|鰤/, /鱈|たら|タラ/, /かじき|カジキ/, /まぐろ|マグロ|ツナ/, /さわら|鰆/, /いわし|イワシ|鰯/, /あじ|アジ|鯵/, /かれい|カレイ|鰈/];
