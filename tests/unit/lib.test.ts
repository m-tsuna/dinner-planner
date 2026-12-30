// 計算の部品のテスト。献立・家族は、すべてにせのデータ
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, dinnerDate, formatYmd, isValidYmd } from "../../lib/dates.ts";
import { kindsOf, lunchKinds, sameAsLunch, usesProtein } from "../../lib/protein.ts";
import { ALLERGEN_NAMES, findAllergens } from "../../lib/allergy.ts";
import { buildPrompt, dishKey, pickGood, readSuggestions } from "../../lib/suggest.ts";
import { findYearMonth, mergeLunches, parseMenu, rowProblems, sortDishes, splitDishes, type TextItem } from "../../lib/menu-pdf.ts";
import { sanitize } from "../../lib/storage.ts";
import { buildRequest, changeSession, clearSuggestions, currentSession, recentDishes } from "../../lib/session.ts";
import { DEFAULT_SETTINGS } from "../../lib/config.ts";
import type { SuggestRequest } from "../../lib/types.ts";

const jst = (s: string) => new Date(`${s}+09:00`);
const dish = (name: string, ingredients: string[]) => ({ name, kind: "grill" as const, ingredients, note: "" });
const req = (o: Partial<SuggestRequest> = {}): SuggestRequest => ({ protein: "鶏もも", vegetables: [], lunch: null, recent: [], shown: [], settings: DEFAULT_SETTINGS, ...o });

test("T2 夜23時と0時半は同じ日、朝4時からは次の日", () => {
  assert.equal(dinnerDate(jst("2027-02-08T23:00:00")), "2027-02-09");
  assert.equal(dinnerDate(jst("2027-02-09T00:30:00")), "2027-02-09");
  assert.equal(dinnerDate(jst("2027-02-09T03:59:59")), "2027-02-09");
  assert.equal(dinnerDate(jst("2027-02-09T04:00:00")), "2027-02-10");
});
test("月末・年末・うるう年をまたぐ", () => {
  assert.equal(dinnerDate(jst("2027-12-31T21:00:00")), "2028-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(isValidYmd("2027-02-29"), false);
  assert.equal(formatYmd("2027-02-09"), "2月9日（火）");
});
test("食材の種類", () => {
  assert.deepEqual(kindsOf("手羽元"), ["chicken"]);
  assert.deepEqual(kindsOf("牛乳"), []);
  assert.deepEqual(kindsOf("花かつお"), []);
  assert.deepEqual(kindsOf("鶏ガラスープの素"), []);
  assert.deepEqual(lunchKinds("魚のフライ", ["生鮭", "鶏もも肉"]), ["fish"]);
  assert.deepEqual(lunchKinds("カレー", ["スキムミルク", "豚もも肉"]), ["pork"]);
  assert.deepEqual(lunchKinds("卵とじ煮", ["豚もも肉", "卵"]), ["egg", "pork"]);
});
test("T4・T13 給食と同じ印", () => {
  const chicken = { kinds: lunchKinds("鶏肉の照り焼き", []) };
  assert.deepEqual(["鶏もも", "鶏ひき", "手羽元", "豚こま", "鮭"].map((f) => sameAsLunch(f, chicken)), [true, true, true, false, false]);
  assert.equal(sameAsLunch("鮭", { kinds: ["fish"] }), true);
  assert.equal(sameAsLunch("鮭", null), false);
});
test("選んだタンパク質が入っているか", () => {
  assert.equal(usesProtein("鶏もも", ["鶏もも肉"]), true);
  assert.equal(usesProtein("鶏もも", ["鶏肉"]), true);
  assert.equal(usesProtein("鶏もも", ["鶏ひき肉"]), false);
  assert.equal(usesProtein("豚ひき", ["豚挽肉"]), true);
  assert.equal(usesProtein("手羽元", ["鶏もも肉"]), false);
  assert.equal(usesProtein("鮭", ["生さけ"]), true);
  assert.equal(usesProtein("鮭", ["さば"]), false);
  assert.equal(usesProtein("ちくわ", ["ちくわ"]), true);
});
test("アレルギーの言い換え", () => {
  const f = (n: string, i: string[], a: string[]) => findAllergens({ name: n, ingredients: i }, a);
  assert.deepEqual(f("サラダ", ["マヨネーズ"], ["卵"]), ["卵"]);
  assert.deepEqual(f("から揚げ", ["たまご"], ["卵"]), ["卵"]);
  assert.deepEqual(f("煮物", ["豆乳"], ["乳"]), []);
  assert.deepEqual(f("グラタン", ["鶏もも"], ["乳", "小麦"]), ["乳", "小麦"]);
  assert.deepEqual(f("焼きそば", ["中華麺"], ["そば"]), []);
});
test("案を確かめて選ぶ（T5〜T8）", () => {
  const found = readSuggestions({ dishes: [
    dish("鶏の照り焼き", ["鶏もも"]), dish("鶏肉のケチャップ煮", ["鶏もも", "玉ねぎ"]), dish("親子煮", ["鶏もも", "卵"]),
    dish("そぼろ丼", ["鶏ひき"]), dish("鶏の塩焼き", ["鶏もも"]), dish("鶏の塩焼", ["鶏もも"]), dish("クリーム煮", ["鶏もも", "人参"]), { name: 1 }, null,
  ] });
  const settings = { ...DEFAULT_SETTINGS, allergens: ["卵"] };
  const good = pickGood(found, req({ settings, recent: ["鶏の照焼"], vegetables: ["にんじん"] }));
  assert.deepEqual(good.map((g) => g.name), ["クリーム煮", "鶏肉のケチャップ煮", "鶏の塩焼き"]);
  assert.equal(dishKey("鶏の照り焼き"), dishKey("鶏の照焼"));
  assert.deepEqual(readSuggestions("こわれた返事"), []);
  const p = buildPrompt(req({ settings, lunch: { main: "豚のみそ焼き", sides: [], soup: "", kinds: ["pork"] } }));
  assert.ok(p.includes("豚のみそ焼き") && p.includes("使えない食材：卵"));
});
test("献立の年月と料理の分け方", () => {
  assert.deepEqual(findYearMonth(["令和 ９年 ２月 予定献立表"]), { year: 2027, month: 2 });
  assert.deepEqual(findYearMonth(["2027年12月"]), { year: 2027, month: 12 });
  assert.equal(findYearMonth(["お知らせ"]), null);
  assert.deepEqual(sortDishes(["ごはん", "鶏のみそ焼き", "豚汁", "みかん", "おひたし", "牛乳"]), { main: "鶏のみそ焼き", sides: ["おひたし"], soup: "豚汁" });
  assert.deepEqual(sortDishes(["きつねうどん（汁）", "天ぷら"]), { main: "きつねうどん（汁）", sides: ["天ぷら"], soup: "" });
});
test("F-01 表を日ごとに分ける。2日分の欄は両方に入る", () => {
  const t = (text: string, x: number, y: number, width = text.length * 9): TextItem => ({ text, x, y, width });
  const row = (y: number, days: string[], w: string, dishes: string[], mat: string[]) => [
    ...days.map((d, i) => t(d, 39, y - 5 - i * 12, 9)), t(w, 59, y - 15, 9), ...dishes.map((d, i) => t(d, 76, y - i * 10)), t("牛乳", 189, y), t("ゼリー", 189, y - 10), ...mat.map((m, i) => t(m, 251, y - i * 10)), t("米", 309, y), t("油", 309, y - 10),
  ];
  const page = [t("令和９年２月", 35, 790), t("日", 38, 767, 9), t("曜", 59, 767, 9), t("昼食献立表", 109, 767, 44), t("午後おやつ", 196, 772, 44), t("血や肉となる", 252, 766, 53), t("働く力や熱と", 310, 766, 53),
    ...row(744, ["1", "・", "15"], "月", ["ごはん", "鶏のみそ焼き", "ひじき煮（人参,豆）,みかん", "豆腐汁"], ["鶏もも肉", "豆腐"]),
    ...row(691, ["2"], "火", ["パン", "魚のフライ", "ポテトサラダ"], ["生鮭", "牛乳"])];
  const m = parseMenu([page]);
  assert.deepEqual([m.year, m.month], [2027, 2]);
  assert.deepEqual(m.rows.map((r) => [r.day, r.weekday, r.main, r.sides, r.soup, r.kinds]), [
    [1, "月", "鶏のみそ焼き", ["ひじき煮（人参,豆）"], "豆腐汁", ["chicken"]],
    [2, "火", "魚のフライ", ["ポテトサラダ"], "", ["fish"]],
    [15, "月", "鶏のみそ焼き", ["ひじき煮（人参,豆）"], "豆腐汁", ["chicken"]],
  ]);
  assert.deepEqual(rowProblems(m.rows[0], 2027, 2, m.rows), []);
  assert.equal(rowProblems(m.rows[0], 2027, 3, m.rows).length, 0); // 2027年の2月と3月は曜日が同じ
  assert.equal(rowProblems(m.rows[0], 2027, 4, m.rows).length, 1);
  assert.deepEqual(parseMenu([[t("お知らせ", 10, 10)]]).rows, []);
  const old = { "2027-01-05": { main: "a", sides: [], soup: "", kinds: [] }, "2027-02-03": { main: "b", sides: [], soup: "", kinds: [] } };
  assert.deepEqual(Object.keys(mergeLunches(old, m.rows, 2027, 2)).sort(), ["2027-01-05", "2027-02-01", "2027-02-02", "2027-02-15"]);
});
test("壊れた保存データは、壊れた項目だけ外す", () => {
  const d = sanitize({ lunches: { "2027-02-01": { main: "煮魚", sides: "x", kinds: ["fish", "?"] }, "2027-99-01": { main: "a" } }, decisions: { "2027-02-01": { name: "カレー" }, "2026-01-01": { name: "古い" }, "2027-02-02": null }, settings: { people: -1, childAge: 5, allergens: ["卵", "?"] }, customProteins: ["ぶり", 3, "ぶり"], session: "x" }, "2027-02-03");
  assert.deepEqual(d.lunches, { "2027-02-01": { main: "煮魚", sides: [], soup: "", kinds: ["fish"] } });
  assert.deepEqual(Object.keys(d.decisions), ["2027-02-01"]);
  assert.deepEqual([d.settings.people, d.settings.childAge, d.settings.allergens, d.customProteins, d.session], [3, 5, ["卵"], ["ぶり"], null]);
  assert.deepEqual(sanitize(null).lunches, {});
});
test("途中の値：同じ夜は残り、次の夜は新しく始まる", () => {
  const s = { ...currentSession(null, "2027-02-02"), protein: "鮭", shown: ["鮭の塩焼き"] };
  assert.equal(currentSession(s, "2027-02-02").protein, "鮭");
  assert.equal(currentSession(s, "2027-02-03").protein, null);
  assert.deepEqual(changeSession(s, { date: "2027-02-05" }).shown, []);
  assert.deepEqual(recentDishes({ "2027-02-01": { name: "A", protein: "" }, "2027-01-01": { name: "古い", protein: "" }, "2027-02-02": { name: "当日", protein: "" } }, "2027-02-02"), ["A"]);
});

test("年月：発行日は使わず、献立の行を優先する。読めなければ null", () => {
  assert.deepEqual(findYearMonth(["令和8年12月25日発行令和9年1月献立表"]), { year: 2027, month: 1 });
  assert.deepEqual(findYearMonth(["令和8年12月", "令和9年1月 献立表"]), { year: 2027, month: 1 });
  assert.deepEqual(findYearMonth(["２月令和9年予定献立表"]), { year: 2027, month: 2 });
  assert.deepEqual(findYearMonth(["令和8年度 1月 予定献立表"]), { year: 2027, month: 1 });
  assert.deepEqual(findYearMonth(["令和8年度 4月 予定献立表"]), { year: 2026, month: 4 });
  assert.equal(findYearMonth(["献立表", "令和9年"]), null);
  assert.equal(findYearMonth(["令和9年1月・2月 献立表"]), null);
});
test("副菜：（ ）の中の「、」では分けない", () => {
  assert.deepEqual(splitDishes("ひじき煮（人参、豆）、おひたし"), ["ひじき煮（人参、豆）", "おひたし"]);
});
test("最後の行の料理が多くても、下の料理を落とさない。注意書きは入れない", () => {
  const t = (text: string, x: number, y: number, width = text.length * 9): TextItem => ({ text, x, y, width });
  const row = (y: number, d: string, w: string, dishes: string[]) => [t(d, 39, y - 10, 9), t(w, 59, y - 15, 9), ...dishes.map((n, i) => t(n, 76, y - i * 10.5)), t("牛乳", 189, y), t("米", 309, y), t("肉", 251, y)];
  const m = parseMenu([[t("令和9年2月献立表", 35, 790), t("日", 38, 767, 9), t("曜", 59, 767, 9), t("昼食", 109, 767, 18), t("おやつ", 196, 767, 27), t("血や肉となる", 252, 766, 53), t("働く力や熱と", 310, 766, 53),
    ...row(744, "1", "月", ["ごはん", "焼き魚", "みそ汁"]), ...row(704, "2", "火", ["ごはん", "煮魚", "みそ汁"]), ...row(664, "3", "水", ["ごはん", "豚肉炒め", "煮物", "おひたし", "みそ汁"]), t("アレルギーは各家庭で確認してください", 75, 595)]]);
  assert.deepEqual([m.rows[2].main, m.rows[2].sides, m.rows[2].soup], ["豚肉炒め", ["煮物", "おひたし"], "みそ汁"]);
});
test("アレルギー：代表的な料理と材料の書き方を見逃さない", () => {
  const cases: Record<string, string[]> = {
    卵: ["鶏のマヨ焼き", "うずら", "かき玉汁", "天津飯", "溶きたまご", "玉子焼き", "てんぷら", "ニラ玉", "鮭フライ", "とんかつ", "コロッケ", "メンチカツ", "はんぺん", "だし巻き"],
    乳: ["モッツァレラ", "パルメザン", "練乳", "マーガリン", "生クリーム", "スキムミルク", "ピザ", "粉チーズ", "カレールウ", "カレールー"],
    小麦: ["鶏の唐揚げ", "から揚げ粉", "コロッケ", "ピザ", "てんぷら", "天ぷら粉", "カレールー", "カレールウ", "パン粉", "焼きそば", "とんかつ", "お麩", "そうめん", "中華そば", "冷やし中華", "担々麺", "蒸し麺"],
    えび: ["むきえび", "海老フライ", "エビ"], かに: ["かにかま", "蟹"], そば: ["そば粉", "蕎麦"], 落花生: ["ピーナッツバター"], くるみ: ["胡桃"],
    アーモンド: ["アーモンド"], あわび: ["鮑"], いか: ["するめいか"], いくら: ["いくら"], オレンジ: ["オレンジ"], カシューナッツ: ["カシューナッツ"], キウイ: ["キウイ"],
    牛肉: ["牛切り落とし", "牛すじ", "牛こま", "合いびき肉", "ビーフ"], ごま: ["白ごま", "胡麻油", "すりごま"], さけ: ["鮭", "サーモン", "生さけ"], さば: ["鯖", "さば缶"],
    大豆: ["豆腐", "しょうゆ", "みそ", "油揚げ"], 鶏肉: ["とりもも肉", "とり肉", "手羽元", "鶏ひき"], バナナ: ["バナナ"], 豚肉: ["豚こま", "ベーコン", "合い挽き肉"],
    マカダミアナッツ: ["マカダミアナッツ"], もも: ["黄桃"], やまいも: ["長芋", "とろろ"], りんご: ["りんご"], ゼラチン: ["粉ゼラチン"],
  };
  assert.deepEqual(Object.keys(cases), ALLERGEN_NAMES);
  for (const [a, foods] of Object.entries(cases)) for (const f of foods) assert.deepEqual(findAllergens({ name: "料理", ingredients: [f] }, [a]), [a], `${a}：${f}`);
  for (const [a, f] of [["小麦", "かつお節"], ["小麦", "フルーツ"], ["そば", "焼きそば"], ["乳", "豆乳"], ["卵", "玉ねぎ"], ["卵", "かつお節"], ["卵", "フライドポテト"], ["乳", "フルーツ"], ["牛肉", "牛乳"], ["牛肉", "牛蒡"], ["鶏肉", "鶏卵"], ["もも", "鶏もも"], ["いか", "すいか"]]) assert.deepEqual(findAllergens({ name: "料理", ingredients: [f] }, [a]), [], `${a}：${f}`);
});
test("アレルギー：ひとこと（note）の読み違いをしない", () => {
  const f = (note: string, a: string) => findAllergens({ name: "煮物", ingredients: ["大根"], note }, [a]).length;
  assert.equal(f("チーズをのせてまろやか", "乳"), 1);
  assert.equal(f("カニの風味", "かに"), 1);
  assert.equal(f("お肉がやわらかに、まろやかに仕上がります", "かに"), 0);
  assert.equal(f("やわらかいから食べやすい", "いか"), 0);
});
test("足した食材は、書き方が違っても見つける", () => {
  assert.equal(usesProtein("えび", ["むきエビ"]), true);
  assert.equal(usesProtein("えび", ["海老"]), true);
  assert.equal(usesProtein("合いびき", ["合い挽き肉"]), true);
  assert.equal(usesProtein("えび", ["いか"]), false);
});
test("条件が変わったかを、送る中身で比べられる", () => {
  const data = { ...sanitize(null), session: { ...currentSession(null, "2027-02-02"), protein: "鮭", suggestions: [dish("鮭の塩焼き", ["鮭"])], shown: ["鮭の塩焼き"] } };
  const a = JSON.stringify(buildRequest(data, "2027-02-02"));
  assert.equal(JSON.stringify(buildRequest(sanitize(JSON.parse(JSON.stringify(data)), "2027-02-01"), "2027-02-02")), a);
  assert.notEqual(JSON.stringify(buildRequest({ ...data, settings: { ...data.settings, allergens: ["卵"] } }, "2027-02-02")), a);
  assert.notEqual(JSON.stringify(buildRequest({ ...data, lunches: { "2027-02-02": { main: "煮魚", sides: [], soup: "", kinds: ["fish"] } } }, "2027-02-02")), a);
  assert.equal(buildRequest(data, "2027-02-03"), null); // 次の夜になったら、食材から選び直す
  assert.deepEqual([clearSuggestions(data.session)?.suggestions, clearSuggestions(data.session)?.protein], [[], "鮭"]);
});

test("加工肉・合いびき・鶏卵・シーチキンの種類", () => {
  assert.equal(usesProtein("豚こま", ["ベーコン"]), false);
  assert.equal(usesProtein("ベーコン", ["ベーコン"]), true);
  assert.deepEqual(kindsOf("合挽肉").sort(), ["beef", "pork"]);
  assert.deepEqual([kindsOf("鶏卵"), kindsOf("シーチキン")], [["egg"], ["fish"]]);
  assert.deepEqual(lunchKinds("肉じゃが", ["かつおだし", "豚もも肉"]), ["pork"]);
  assert.deepEqual(kindsOf("かつおのたたき"), ["fish"]);
  assert.deepEqual(lunchKinds("カレーライス", ["鶏卵", "豚もも肉"]), ["pork"]);
});
test("味の付いた主食は、おかずがあれば主菜にしない", () => {
  assert.deepEqual(sortDishes(["わかめごはん", "鮭の塩焼き", "おひたし", "みそ汁"]), { main: "鮭の塩焼き", sides: ["わかめごはん", "おひたし"], soup: "みそ汁" });
  assert.equal(sortDishes(["わかめごはん", "ハンバーグ", "ツナサラダ", "みそ汁"]).main, "ハンバーグ");
  assert.deepEqual(sortDishes(["ごはん（胚芽米）", "鮭の塩焼き", "おひたし"]), { main: "鮭の塩焼き", sides: ["おひたし"], soup: "" });
  assert.equal(sortDishes(["鶏そぼろごはん", "おひたし"]).main, "鶏そぼろごはん");
  assert.equal(sortDishes(["カレーライス", "サラダ"]).main, "カレーライス");
});
test("出した案の名前が多いときは、新しい方を残す", () => {
  const shown = Array.from({ length: 63 }, (_, i) => `案${i}`);
  const r = sanitize({ session: { ...currentSession(null, "2027-02-02"), shown } }).session?.shown ?? [];
  assert.deepEqual([r.length, r.at(-1)], [60, "案62"]);
});
