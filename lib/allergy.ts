// アレルギーの食材が案に入っていないかを、プログラムでも調べる（AI の答えだけに頼らない）
// 迷うものは「入っている」とみなして外す

/** 選べるアレルギーと、その食材を含む言葉（ひらがなはカタカナに直してから比べる） */
export const ALLERGENS: Record<string, string[]> = {
  卵: ["卵", "玉子", "タマゴ", "エッグ", "マヨ", "タルタル", "オーロラソース", "オムライス", "オムレツ", "オムソバ", "親子丼", "親子煮", "他人丼", "カツ丼", "茶碗蒸", "茶ワン蒸", "ピカタ", "カルボナーラ", "カスタード", "ウズラ", "カキ玉", "カキタマ", "カニ玉", "ニラ玉", "天津", "月見", "目玉焼", "キッシュ", "フレンチトースト", "天プラ", "テンプラ", "天麩羅", "カキ揚", "フリッター", "南蛮漬", "チキン南蛮", "オ好ミ焼", "タコ焼", "ホットケーキ", "パンケーキ", "シーザー", "フライ", "カツ", "コロッケ", "メンチ", "ナゲット", "唐揚粉", "唐揚ゲ粉", "カラアゲ粉", "カラ揚ゲ粉", "冷ヤシ中華"],
  乳: ["牛乳", "ミルク", "チーズ", "バター", "マーガリン", "クリーム", "ヨーグルト", "粉乳", "練乳", "脱脂乳", "グラタン", "シチュー", "ホワイトソース", "ベシャメル", "ドリア", "ピザ", "ラザニア", "カルボナーラ", "チャウダー", "ポタージュ", "モッツァレラ", "モツァレラ", "パルメザン", "パルミジャーノ", "リコッタ", "カッテージ", "マスカルポーネ", "ストロガノフ", "シーザー", "乳製品", "ラッシー", "ルウ", "ルー", "ハヤシライス"],
  小麦: ["小麦", "薄力粉", "強力粉", "中力粉", "打チ粉", "パン", "トースト", "クルトン", "ウドン", "ソウメン", "素麺", "冷麦", "ヒヤムギ", "ニュウメン", "ホウトウ", "スイトン", "パスタ", "スパゲ", "マカロニ", "ペンネ", "ラザニア", "ナポリタン", "ミートソース", "カルボナーラ", "ラーメン", "チャンポン", "麺", "中華ソバ", "冷ヤシ中華", "ソバメシ", "焼キソバ", "焼ソバ", "皿ウドン", "ルウ", "ルー", "天プラ", "テンプラ", "天麩羅", "カキ揚", "餃子", "ギョウザ", "ギョーザ", "シュウマイ", "シューマイ", "焼売", "ワンタン", "雲呑", "春巻", "麩", "グラタン", "ドリア", "シチュー", "ホワイトソース", "ベシャメル", "ピザ", "コロッケ", "オ好ミ焼", "タコ焼", "チヂミ", "フライ", "カツ", "メンチ", "ナゲット", "ムニエル", "ピカタ", "フリッター", "唐揚", "カラ揚", "カラアゲ", "チキン南蛮", "南蛮漬", "ホットケーキ", "パンケーキ", "クラッカー", "ビスケット", "クッキー", "オ麩"],
  えび: ["エビ", "海老", "蝦", "シュリンプ", "ガーリックシュリンプ"],
  かに: ["カニ", "蟹"],
  そば: ["ソバ", "蕎麦"],
  落花生: ["落花生", "ピーナッツ", "ピーナツ", "ピーナット"],
  くるみ: ["クルミ", "胡桃", "ウォルナッツ"],
};
export const ALLERGEN_NAMES = Object.keys(ALLERGENS);

/** 「ほかのアレルギー」に書き足されやすいもの。inputs は、短くてほかの食材と紛らわしいので、書いた言葉がぴったり同じときだけ使う */
const EXTRA: { inputs?: string[]; words: string[] }[] = [
  { words: ["ゴマ", "胡麻", "タヒニ", "棒々鶏", "バンバンジー", "担々"] },
  { words: ["大豆", "豆腐", "豆乳", "納豆", "味噌", "ミソ", "醤油", "ショウユ", "正油", "キナコ", "黄ナ粉", "厚揚", "油揚", "オカラ", "湯葉", "枝豆", "テンペ"] },
  { words: ["サバ", "鯖"] },
  { words: ["サケ", "鮭", "サーモン", "シャケ", "イクラ", "スジコ"] },
  { words: ["イカ", "烏賊"] },
  { words: ["タコ", "蛸"] },
  { words: ["タラ", "鱈"] },
  { words: ["ブリ", "鰤", "ハマチ"] },
  { words: ["アジ", "鯵"] },
  { words: ["イワシ", "鰯", "シラス", "ジャコ"] },
  { words: ["マグロ", "鮪", "ツナ"] },
  { words: ["カツオ", "鰹"] },
  { words: ["アサリ", "浅利"] },
  { words: ["ホタテ", "帆立"] },
  { inputs: ["カキ"], words: ["牡蠣", "カキフライ", "オイスター"] },
  { words: ["アワビ", "鮑"] },
  { words: ["山芋", "ヤマイモ", "ヤマノイモ", "長芋", "ナガイモ", "大和芋", "トロロ"] },
  { inputs: ["モモ"], words: ["桃", "ピーチ"] },
  { words: ["リンゴ", "林檎", "アップル"] },
  { words: ["バナナ"] },
  { words: ["オレンジ"] },
  { words: ["キウイ", "キーウィ", "キウィ"] },
  { words: ["マツタケ", "松茸"] },
  { words: ["ゼラチン"] },
  { words: ["アーモンド"] },
  { words: ["カシュー"] },
  { words: ["マカダミア"] },
  { words: ["トマト", "ケチャップ", "ミートソース", "ナポリタン"] },
  { words: ["ニンニク", "ガーリック", "大蒜"] },
  { inputs: ["牛"], words: ["牛肉", "牛コマ", "牛ヒキ", "牛挽", "牛バラ", "牛薄切", "牛モモ", "合挽", "合イ挽", "合イビキ", "ビーフ"] },
  { inputs: ["豚"], words: ["豚", "ポーク", "ベーコン", "ハム", "ウインナー", "ウィンナー", "ソーセージ", "トンカツ", "合挽", "合イ挽", "合イビキ"] },
  { inputs: ["鶏"], words: ["鶏", "チキン", "ササミ", "手羽", "ツクネ"] },
];

/** 「魚」と書かれたときは、上の魚の組と、下の言葉を全部使う */
const FISH = ["サバ", "サケ", "タラ", "ブリ", "アジ", "イワシ", "マグロ", "カツオ"];
const MORE_FISH = ["魚", "フィッシュ", "シーチキン", "カジキ", "カレイ", "鰈", "ヒラメ", "平目", "サワラ", "鰆", "サンマ", "鯛", "ホキ", "ホッケ", "シシャモ", "ウナギ", "鰻", "アナゴ", "穴子", "メルルーサ", "シイラ", "メバル", "スズキ", "ニシン", "ワカサギ", "ムツ", "太刀", "チクワ", "カマボコ", "蒲鉾", "ハンペン", "サツマ揚", "ツミレ", "魚肉", "アンチョビ", "ニボシ", "煮干"];
const SHELL = ["エビ", "カニ", "イカ", "タコ", "アサリ", "ホタテ", "アワビ", "牡蠣"];
function seafood(withShell: boolean): string[] {
  const names = withShell ? [...FISH, ...SHELL] : FISH;
  const groups = [...Object.values(ALLERGENS), ...EXTRA.map((g) => g.words)];
  return [...MORE_FISH, ...groups.filter((ws) => ws.some((w) => names.includes(w))).flat()];
}

/** 書いた文字の中から、同じ言葉に当たっても別の食材のものを先に除く */
const IGNORE: Record<string, RegExp> = {
  そば: /焼キ?ソバ|中華ソバ|ソバメシ/g,
  小麦: /カツオ|フルーツ|ブルー|グルー|フライドポテト|フライパン/g,
  卵: /カツオ|フライドポテト|フライパン/g,
  乳: /フルーツ|ブルー|グルー/g,
};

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

/** 書き足された言葉を、調べる言葉の一覧に直す。known は、書き方の違いまで調べられるか */
function wordsFor(name: string): { words: string[]; known: boolean; ignore?: RegExp } {
  const key = normalizeFood(name).replace(/アレルギー$/, "");
  if (!key) return { words: [], known: true };
  for (const [label, words] of Object.entries(ALLERGENS)) {
    if (normalizeFood(label) === key) return { words, known: true, ignore: IGNORE[label] };
  }
  if (key === "魚" || /^魚介|^魚貝|^シーフード/.test(key)) return { words: seafood(key !== "魚"), known: true };
  const exact = EXTRA.find((g) => g.inputs?.includes(key));
  if (exact) return { words: exact.words, known: true };
  // 「鶏卵」「小麦粉」「ごま油」のように、表の言葉を含むものも、その組の言葉で調べる
  const groups = [...Object.values(ALLERGENS), ...EXTRA.map((g) => g.words)].filter((ws) => ws.some((w) => key.includes(w)));
  return { words: [key, ...groups.flat()], known: groups.length > 0 };
}

/** 書いた文字のとおりにしか調べられない言葉（画面で知らせる） */
export function literalOnly(other: string): string[] {
  return splitWords(other).filter((w) => !wordsFor(w).known);
}

/** 案に入っているアレルギーの名前。無ければ空 */
export function findAllergens(dish: { name: string; ingredients: string[]; note?: string }, allergies: string[]): string[] {
  // 「チーズをのせて」のように、ひとことにだけ出てくることもあるので一緒に調べる
  const texts = [dish.name, ...dish.ingredients, dish.note ?? ""].map(normalizeFood);
  return allergies.filter((a) => {
    const { words, ignore } = wordsFor(a);
    return texts.some((t) => {
      const text = ignore ? t.replace(ignore, "") : t;
      return words.some((w) => text.includes(w));
    });
  });
}
