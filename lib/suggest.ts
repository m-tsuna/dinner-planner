// AI が出した案を確かめて選ぶ・AI への頼み方を作る（通信はしない）
import { ASK_COUNT, SHOW_COUNT } from "./config.ts";
import { allergyNames, findAllergens, normalizeFood } from "./allergy.ts";
import { usesProtein } from "./protein.ts";
import { DISH_KINDS, type Suggestion, type SuggestRequest } from "./types.ts";

/** 同じ料理かどうかを比べるための名前（「鶏の照り焼き」と「鶏の照焼き」などをそろえる） */
export function dishKey(name: string): string {
  return normalizeFood(name).replace(/\(.*?\)|[ノキリ・]/g, "");
}

const ALIASES = [["にんじん", "人参"], ["玉ねぎ", "玉葱", "たまねぎ"], ["ほうれん草", "ほうれんそう"], ["大根", "だいこん"], ["キャベツ"], ["小松菜", "こまつな"]].map((g) => g.map(normalizeFood));

export function usesVegetable(veg: string, ingredients: string[]): boolean {
  const v = normalizeFood(veg);
  const words = ALIASES.find((g) => g.includes(v)) ?? [v];
  return ingredients.some((i) => words.some((w) => normalizeFood(i).includes(w)));
}

/** AI の返事（形はまだ信用しない）を案の一覧にする */
export function readSuggestions(raw: unknown): Suggestion[] {
  const list = (raw as { dishes?: unknown } | null)?.dishes;
  if (!Array.isArray(list)) return [];
  const out: Suggestion[] = [];
  for (const x of list) {
    if (!x || typeof x !== "object") continue;
    const { name, kind, ingredients, note } = x as Record<string, unknown>;
    if (typeof name !== "string" || !name.trim() || name.length > 40 || !Array.isArray(ingredients)) continue;
    const foods = ingredients.filter((i): i is string => typeof i === "string" && !!i.trim()).map((i) => i.trim());
    if (!foods.length) continue;
    out.push({
      name: name.trim(),
      kind: DISH_KINDS.find((k) => k === kind) ?? "grill",
      ingredients: foods,
      note: typeof note === "string" ? note.trim().slice(0, 80) : "",
    });
  }
  return out;
}

/** 決まりに合う案だけを残す。already はすでに合格した案 */
export function pickGood(found: Suggestion[], req: SuggestRequest, already: Suggestion[] = []): Suggestion[] {
  const allergies = allergyNames(req.settings);
  const used = new Set([...req.recent, ...req.shown, ...already.map((s) => s.name)].map(dishKey));
  const lunchNames = req.lunch ? [req.lunch.main, ...req.lunch.sides, req.lunch.soup] : [];
  for (const n of lunchNames) if (n) used.add(dishKey(n));
  const good: Suggestion[] = [];
  for (const s of found) {
    if (used.has(dishKey(s.name))) continue;
    if (findAllergens(s, allergies).length) continue;
    if (!usesProtein(req.protein, s.ingredients)) continue;
    used.add(dishKey(s.name));
    good.push(s);
  }
  // 使いたい野菜が多く入っている案を先にする
  const score = (s: Suggestion) => req.vegetables.filter((v) => usesVegetable(v, s.ingredients)).length;
  return [...already, ...good.sort((a, b) => score(b) - score(a))].slice(0, SHOW_COUNT);
}

export function buildPrompt(req: SuggestRequest): string {
  const { settings: s, lunch } = req;
  const allergies = allergyNames(s);
  const list = (a: string[]) => (a.length ? a.join("、") : "なし");
  return `あなたは、保育園の給食の献立を考える管理栄養士です。家庭の「明日の夕飯」の主菜の案を${ASK_COUNT}個考えてください。

いちばん大事なこと：
- ${s.childAge}歳の子どもが喜んで食べる味付けと、食べやすさを基本にする（甘辛、ケチャップ、甘口のカレー味、クリーム味、みそ味など）
- 辛いもの、苦いもの、酸味の強いもの、かみ切りにくいものは避ける
- 保育園の給食に出るような、家庭で作りやすい料理にする

守ること：
- 主役の食材は「${req.protein}」。どの案にも必ず使う。同じ種類でも別の部位や形（ひき肉と切った肉など）に変えない
- 使いたい野菜：${list(req.vegetables)}。あるときは、どの案にも1つ以上使い、できるだけ多く使う
- アレルギーで使えない食材：${list(allergies)}。衣、つなぎ、ソース、付け合わせにも使わない
- 苦手なもの：${s.dislikes || "なし"}。使わない
- 明日の給食：${lunch ? [lunch.main, ...lunch.sides, lunch.soup].filter(Boolean).join("、") : "なし"}。料理も味付けも似ないようにする
- 最近作った料理：${list(req.recent)}。同じ料理や、よく似た料理を出さない
- すでに出した案：${list(req.shown)}。これと違う料理にする
- ${ASK_COUNT}個は、味付けも調理法もなるべくばらばらにする

それぞれの項目：
- name：料理名。レシピを検索して見つかる、ふつうの短い名前（15文字以内）。例「鶏肉のケチャップ煮」
- kind：調理法。grill（焼く）、simmer（煮る）、fry（揚げる）、stirfry（炒める）、soup（汁もの・シチュー・カレー）、rice（丼・ごはんもの）、noodle（麺）、bake（オーブン）から1つ
- ingredients：使う材料の名前を全部。主役の食材は「${req.protein}」と書く。衣、つなぎ、調味料も入れる。分量は書かない
- note：子どもが食べやすい点を、やさしい日本語で1文（40文字以内）

量は${s.people}人分を考えていますが、分量や作り方は書かないでください。`;
}
