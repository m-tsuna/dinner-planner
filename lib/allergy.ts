// アレルギーの食材が案に入っていないかを、プログラムでも調べる（AI の答えだけに頼らない）
// 迷うものは「入っている」とみなして外す

/** 選べるアレルギーと、その食材を含む言葉（ひらがなはカタカナに直してから比べる） */
export const ALLERGENS: Record<string, string[]> = {
  卵: ["卵", "玉子", "タマゴ", "エッグ", "マヨネーズ", "タルタル", "オムライス", "オムレツ", "親子丼", "茶碗蒸シ", "ピカタ", "カルボナーラ", "カスタード"],
  乳: ["牛乳", "ミルク", "チーズ", "バター", "クリーム", "ヨーグルト", "粉乳", "グラタン", "シチュー", "ホワイトソース", "ドリア", "乳製品"],
  小麦: ["小麦", "薄力粉", "強力粉", "パン", "ウドン", "ソウメン", "素麺", "パスタ", "スパゲ", "マカロニ", "ラーメン", "中華麺", "焼キソバ", "ルウ", "ルー", "天プラ", "餃子", "ギョウザ", "シュウマイ", "ワンタン", "春巻", "麩", "グラタン", "シチュー", "オ好ミ焼キ", "フライ", "カツ", "ムニエル"],
  えび: ["エビ", "海老", "蝦", "シュリンプ"],
  かに: ["カニ", "蟹"],
  そば: ["ソバ", "蕎麦"],
  落花生: ["落花生", "ピーナッツ", "ピーナツ"],
  くるみ: ["クルミ", "胡桃"],
};
export const ALLERGEN_NAMES = Object.keys(ALLERGENS);

export function normalizeFood(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .replace(/\s/g, "")
    .toLowerCase();
}

export function splitWords(s: string): string[] {
  return s.split(/[、,，・\s]+/).map((x) => x.trim()).filter(Boolean);
}

/** 避ける食材の名前の一覧（画面で選んだもの＋書き足したもの） */
export function allergyNames(settings: { allergens: string[]; otherAllergens: string }): string[] {
  return [...new Set([...settings.allergens, ...splitWords(settings.otherAllergens)])];
}

/** 案に入っているアレルギーの名前。無ければ空 */
export function findAllergens(dish: { name: string; ingredients: string[]; note?: string }, allergies: string[]): string[] {
  const texts = [dish.name, ...dish.ingredients].map(normalizeFood);
  return allergies.filter((a) => {
    // 「たまご」「玉子」と書き足されたときも、一覧の「卵」と同じ言葉で調べる
    const key = normalizeFood(a);
    const group = Object.entries(ALLERGENS).find(([name, ws]) => normalizeFood(name) === key || ws.some((w) => normalizeFood(w) === key));
    // 一覧にあるものは表の言葉だけで調べる（「乳」の1文字だと「豆乳」にも当たるため）
    const words = group ? group[1].map(normalizeFood) : [key];
    return texts.some((t) => {
      const text = group?.[0] === "そば" ? t.replace(/焼キソバ|中華ソバ/g, "") : t;
      return words.some((w) => text.includes(w));
    });
  });
}
