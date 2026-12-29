// アプリで使うデータの形

/** タンパク質の大きな種類。「給食と同じ」の印は、この種類で決める */
export type Kind = "chicken" | "pork" | "beef" | "fish" | "egg" | "soy";
export const KIND_LABEL: Record<Kind, string> = { chicken: "鶏", pork: "豚", beef: "牛", fish: "魚", egg: "卵", soy: "豆" };
export const KINDS = Object.keys(KIND_LABEL) as Kind[];

/** 1日分の給食 */
export type Lunch = { main: string; sides: string[]; soup: string; kinds: Kind[] };

/** 料理の種類（カードの絵を選ぶため） */
export const DISH_KINDS = ["grill", "simmer", "fry", "stirfry", "soup", "rice", "noodle", "bake"] as const;
export type DishKind = (typeof DISH_KINDS)[number];

/** 夕飯の案 */
export type Suggestion = { name: string; kind: DishKind; ingredients: string[]; note: string };

export type Settings = {
  people: number;
  childAge: number;
  /** 一覧から選んだアレルギー（lib/allergy.ts の名前） */
  allergens: string[];
  /** 一覧にないアレルギー。「、」で区切って入れる */
  otherAllergens: string;
  /** 苦手なもの */
  dislikes: string;
};

/** その日に決めた夕飯（1日に1つ） */
export type Decision = { name: string; protein: string };

/** 夕飯を決めている途中の値。最初に出る日（baseDate）が変わったら捨てる */
export type Session = {
  baseDate: string;
  date: string;
  protein: string | null;
  vegetables: string[];
  suggestions: Suggestion[];
  /** 一度出した案の名前（「別の案を出す」で避けるため） */
  shown: string[];
};

export type AppData = {
  /** "YYYY-MM-DD" → 給食 */
  lunches: Record<string, Lunch>;
  settings: Settings;
  /** "YYYY-MM-DD" → 決めた夕飯 */
  decisions: Record<string, Decision>;
  customProteins: string[];
  customVegetables: string[];
  session: Session | null;
};

/** 案を出すためにサーバーへ送る中身 */
export type SuggestRequest = {
  protein: string;
  vegetables: string[];
  lunch: Lunch | null;
  /** 最近作った料理の名前 */
  recent: string[];
  shown: string[];
  settings: Settings;
};
