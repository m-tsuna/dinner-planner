// テスト用の、にせの献立表の PDF を作る（本物と同じ列の並び。料理はすべて架空の組み合わせ）
const ROWS = [
  // [日, 曜, 昼食, おやつ, 血や肉になる材料]
  [["1", "・", "15"], "月", ["ごはん", "鶏肉のみそ焼き", "ひじきの煮物", "すまし汁（豆腐）", "りんご"], ["牛乳", "おにぎり"], ["鶏もも肉", "豆腐", "牛乳"]],
  [["2", "・", "16"], "火", ["ロールパン", "魚のフライ", "ポテトサラダ", "牛乳"], ["牛乳", "そぼろごはん"], ["生鮭", "豚挽肉"]],
  [["3", "・", "17"], "水", ["カレーライス", "牛乳"], ["牛乳", "クッキー"], ["豚もも肉", "スキムミルク"]],
  [["4"], "木", ["ごはん", "豆腐ハンバーグ", "おひたし", "みそ汁（わかめ）"], ["牛乳", "蒸しパン"], ["絹豆腐", "鶏挽肉"]],
];
export function menuHtml({ title = "令和９年 ２月 予定献立表（テスト）" } = {}) {
  const at = (x, y, s) => `<span style="left:${x}pt;top:${y}pt">${s}</span>`;
  const out = [at(28, 36, title), at(462, 45, "テストほいくえん"), at(38, 60, "日"), at(59, 60, "曜"), at(109, 60, "昼食献立表"), at(196, 56, "午後おやつ"), at(252, 61, "血や肉となる"), at(312, 61, "働く力や熱と"), at(370, 61, "体の調子を整")];
  ROWS.forEach(([days, w, lunch, snack, body], n) => {
    const y = 84 + n * 56;
    days.forEach((d, i) => out.push(at(39, y + 8 + i * 11, d)));
    out.push(at(59, y + 20, w));
    lunch.forEach((d, i) => out.push(at(76, y + i * 10.5, d)));
    snack.forEach((d, i) => out.push(at(189, y + i * 10.5, d)));
    body.forEach((d, i) => out.push(at(251, y + i * 10.5, d)));
    ["米", "油", "砂糖"].forEach((d, i) => out.push(at(309, y + i * 10.5, d)));
    out.push(at(484, y, "エネルギー"));
  });
  return `<!doctype html><meta charset="utf-8"><style>@page{size:A4;margin:0}body{margin:0;font:8pt "Hiragino Sans"}span{position:absolute;white-space:nowrap}</style>${out.join("")}`;
}
