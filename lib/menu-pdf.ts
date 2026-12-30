// 献立表の PDF から取り出した「文字と位置」を、日ごとの給食に分ける（通信も AI も使わない）
//
// 文字だけを順に読むと前後の日が混ざるので、表の見出しの位置で列を、曜日の位置で行を分ける。
import { WEEKDAYS, isValidYmd, toYmd, weekdayOf } from "./dates.ts";
import { kindsOf, lunchKinds } from "./protein.ts";
import type { Kind, Lunch } from "./types.ts";

/** PDF の中の文字1つ分。y は下から上に大きくなる */
export type TextItem = { text: string; x: number; y: number; width: number };

/** 確認画面で見せる1日分（日付は年月と組み合わせて決まる） */
export type MenuRow = { day: number; weekday: string; main: string; sides: string[]; soup: string; kinds: Kind[] };
export type ParsedMenu = { year: number | null; month: number | null; rows: MenuRow[] };

const HEADERS = { day: /^日$/, weekday: /^曜日?$/, lunch: /昼食|給食|^献立/, snack: /おやつ/, body: /血や肉|^赤/, power: /働く力|熱や力|^黄/ };
const STAPLE = /^(ごはん|ご飯|麦ごはん|胚芽ごはん|ロールパン|食パン|パン|牛乳|お茶|麦茶)$/;
/** 「わかめごはん」「黒糖パン」など、味の付いた主食 */
const FLAVORED_STAPLE = /(ごはん|ご飯|おにぎり|パン|トースト)$/;
const FRUIT = /^(みかん|りんご|バナナ|オレンジ|いちご|苺|キウイ|キウイフルーツ|柿|梨|ぶどう|メロン|すいか|スイカ|パイン|パイナップル|桃|果物|フルーツ|いよかん|伊予柑|ポンカン|デコポン|はっさく|清見オレンジ|ネーブル)$/;
const SOUP = /(汁|スープ|ポタージュ|ミネストローネ|チャウダー)$/;
/** 同じ日の料理とみなす、行と行のすき間の上限（実物は約10.5） */
const LINE_GAP_MAX = 16;
/** 副菜だと分かる名前 */
const SIDE = /(サラダ|和え|あえ|浸し|ひたし|ナムル|酢の物|漬物|浅漬け?|甘酢漬け?|きんぴら|きんぴらごぼう|ひじき|ひじきの?煮物?|煮豆)$/;
/** 「ごはん（胚芽米）」の（ ）を外す */
const bare = (s: string) => s.replace(/[（(].*?[）)]/g, "").trim();
const nfkc = (s: string) => s.normalize("NFKC").trim();

/**
 * すぐ隣に並んだ文字を1つにつなげる（PDF によっては「昼」「食」のように1文字ずつ入っている）。
 * 見た目が同じ別の文字（部首用の「⽉」など）も、ふつうの漢字に直す
 */
export function joinItems(items: TextItem[]): TextItem[] {
  const out: TextItem[] = [];
  const sorted = items
    .filter((i) => i.text.trim())
    .map((i) => ({ ...i, text: i.text.replace(/[\u2e80-\u2fdf]/g, (c) => c.normalize("NFKC")) }))
    .sort((a, b) => a.x - b.x);
  for (const i of sorted) {
    const prev = out.findLast((o) => Math.abs(o.y - i.y) < 2 && i.x - (o.x + o.width) < 1.5 && i.x - (o.x + o.width) > -2);
    if (prev) {
      prev.text += i.text;
      prev.width = i.x + i.width - prev.x;
    } else out.push(i);
  }
  return out;
}

/**
 * 献立表の年月を探す。発行日（「12月25日」のように日まであるもの）は使わない。
 * 「献立」と同じ行を先に見て、読めなければ null（本人に選んでもらう）
 */
export function findYearMonth(lines: string[]): { year: number; month: number } | null {
  const all = lines.map((l) => l.normalize("NFKC").replace(/\s/g, "").replace(/(令和(\d{1,2}|元)年|20\d\d年)?\d{1,2}月\d{1,2}日/g, "／"));
  const read = (t: string) => {
    // 「令和8年度」より、「度」の付かない「令和9年」を優先する
    const years = [...t.matchAll(/(?:令和(\d{1,2}|元)|(20\d\d))年(度?)/g)];
    const y = years.find((m) => !m[3]) ?? years[0];
    const base = !y ? 0 : y[2] ? Number(y[2]) : 2018 + (y[1] === "元" ? 1 : Number(y[1]));
    const months = new Set([...t.matchAll(/(\d{1,2})月/g)].map((m) => Number(m[1])).filter((m) => m >= 1 && m <= 12));
    const month = [...months][0];
    // 「令和8年度 1月」は、年度の途中で年が変わるので次の年
    return base && months.size === 1 ? { year: base + (y[3] && month <= 3 ? 1 : 0), month } : null;
  };
  for (const l of all) if (l.includes("献立") && read(l)) return read(l);
  for (const l of all) if (read(l)) return read(l);
  return null;
}

/** 料理の一覧を、主菜・副菜・汁物に分ける。ごはん・牛乳・果物は外す */
export function sortDishes(dishes: string[]): { main: string; sides: string[]; soup: string } {
  const rest = dishes.filter((d) => (kindsOf(d).length > 0 || !STAPLE.test(bare(d))) && !FRUIT.test(bare(d)));
  // 「きつねうどん（汁）」を汁物にしないよう、（ ）を外した名前で見る
  const soups = rest.filter((d) => SOUP.test(bare(d)));
  const others = rest.filter((d) => !soups.includes(d));
  // 「わかめごはん、焼き魚」のような日は、焼き魚を主菜にする。「鶏そぼろごはん」はそのまま主菜
  if (others[0] && FLAVORED_STAPLE.test(bare(others[0])) && !kindsOf(others[0]).length) {
    // 肉や魚の料理 → 副菜らしくない料理（3品以上のとき）→ 肉や魚の入った副菜、の順に探す
    const find = (ok: (d: string) => boolean) => others.findIndex((d, n) => n > 0 && ok(d));
    const meat = (d: string) => kindsOf(d).length > 0;
    const side = (d: string) => SIDE.test(bare(d));
    const at = [find((d) => meat(d) && !side(d)), others.length > 2 ? find((d) => !side(d)) : -1, find(meat)].find((n) => n > 0) ?? 0;
    if (at) others.unshift(...others.splice(at, 1));
  }
  return { main: others[0] ?? "", sides: others.slice(1), soup: soups.join("、") };
}

/** 列の左端。見出しは中央ぞろえなので、中身の書き出しで一番多い位置を使う */
function columnStart(body: TextItem[], header: TextItem): number {
  const count = new Map<number, number>();
  for (const i of body) {
    if (i.x < header.x - 45 || i.x > header.x + header.width) continue;
    const x = Math.round(i.x);
    count.set(x, (count.get(x) ?? 0) + 1);
  }
  const best = [...count].sort((a, b) => b[1] - a[1])[0];
  return (best && best[1] >= 3 ? best[0] : header.x) - 4;
}

/** 同じ高さの文字をつなげ、上から順の行にする */
function toLines(items: TextItem[]): string[] {
  const lines: { y: number; items: TextItem[] }[] = [];
  for (const i of [...items].sort((a, b) => b.y - a.y)) {
    const line = lines.find((l) => Math.abs(l.y - i.y) < 4);
    if (line) line.items.push(i);
    else lines.push({ y: i.y, items: [i] });
  }
  return lines.map((l) => l.items.sort((a, b) => a.x - b.x).map((i) => i.text).join("")).map((s) => s.trim());
}

/** 「,」で区切る。（ ）の中の区切りでは切らない */
export function splitDishes(line: string): string[] {
  return line.split(/[,，、](?![^（(]*[）)])/).map((s) => s.trim()).filter(Boolean);
}

function parsePage(all: TextItem[]): MenuRow[] {
  const items = joinItems(all);
  const weekdayHeader = items.find((i) => HEADERS.weekday.test(nfkc(i.text)));
  if (!weekdayHeader) return [];
  const headerAt = (re: RegExp) => items.find((i) => re.test(nfkc(i.text)) && Math.abs(i.y - weekdayHeader.y) < 15 && i.x > weekdayHeader.x);
  const snack = headerAt(HEADERS.snack);
  const bodyHead = headerAt(HEADERS.body);
  const power = headerAt(HEADERS.power);
  const lunchHead = headerAt(HEADERS.lunch);
  const next = snack ?? bodyHead;
  if (!lunchHead || !next) return [];

  const body = items.filter((i) => i.y < weekdayHeader.y - 5);
  const lunchLeft = weekdayHeader.x + weekdayHeader.width + 2;
  const lunchRight = columnStart(body, next);
  const marks = body
    .filter((i) => Math.abs(i.x - weekdayHeader.x) < 8 && WEEKDAYS.includes(nfkc(i.text)))
    .sort((a, b) => b.y - a.y);
  if (!marks.length) return [];

  // 行の境目。各行の先頭にある「エネルギー」が曜日と同じ数だけあればその位置、無ければ曜日と曜日の真ん中
  const energy = body.filter((i) => nfkc(i.text) === "エネルギー").sort((a, b) => b.y - a.y);
  const gaps = marks.slice(1).map((m, n) => marks[n].y - m.y).sort((a, b) => a - b);
  const height = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 50;
  const tops = energy.length === marks.length && energy.every((e, n) => e.y >= marks[n].y && (n === 0 || e.y < marks[n - 1].y))
    ? energy.map((e) => e.y + 4)
    : marks.map((m, n) => (n === 0 ? m.y + height / 2 : (marks[n - 1].y + m.y) / 2));

  // 最後の行には次の行が無い。ほかの行より料理が多いこともあるので、料理が続いている所までを行に含める
  const lastTop = tops[tops.length - 1];
  let lastBottom = lastTop - height;
  const ys = body.filter((i) => i.x >= lunchLeft && i.x < lunchRight && i.y <= lastTop).map((i) => i.y).sort((a, b) => b - a);
  for (let n = 1; n < ys.length && ys[n - 1] - ys[n] < LINE_GAP_MAX; n++) lastBottom = Math.min(lastBottom, ys[n] - 1);

  const rows: MenuRow[] = [];
  marks.forEach((mark, n) => {
    const top = tops[n];
    const bottom = tops[n + 1] ?? lastBottom;
    const inRow = body.filter((i) => i.y <= top && i.y > bottom);
    const dishes = toLines(inRow.filter((i) => i.x >= lunchLeft && i.x < lunchRight)).flatMap(splitDishes);
    const sorted = sortDishes(dishes);
    if (!sorted.main && !sorted.soup) return; // 休みの日など
    let materials: string[] = [];
    if (bodyHead && power) {
      const left = columnStart(body, bodyHead);
      const right = columnStart(body, power);
      materials = toLines(inRow.filter((i) => i.x >= left && i.x < right)).flatMap(splitDishes);
    }
    const kinds = lunchKinds(sorted.main, materials);
    // 「4・18」のような欄は、両方の日に入れる
    const dayText = toLines(inRow.filter((i) => i.x < weekdayHeader.x - 2)).map(nfkc).join(" ");
    for (const d of dayText.match(/\d{1,2}/g) ?? []) {
      const day = Number(d);
      if (day >= 1 && day <= 31) rows.push({ day, weekday: nfkc(mark.text), ...sorted, sides: [...sorted.sides], kinds: [...kinds] });
    }
  });
  return rows;
}

export function parseMenu(pages: TextItem[][]): ParsedMenu {
  const ym = pages.map((p) => findYearMonth(toLines(joinItems(p)))).find(Boolean);
  const rows = pages.flatMap(parsePage).sort((a, b) => a.day - b.day);
  return { year: ym?.year ?? null, month: ym?.month ?? null, rows };
}

/** 確認画面で「確かめてください」と出す理由。無ければ空 */
export function rowProblems(row: MenuRow, year: number, month: number, rows: MenuRow[]): string[] {
  const out: string[] = [];
  const ymd = toYmd(year, month, row.day);
  if (!isValidYmd(ymd)) out.push(`${month}月${row.day}日はありません`);
  else if (weekdayOf(ymd) !== row.weekday) out.push(`${month}月${row.day}日は${weekdayOf(ymd)}曜日ですが、献立表は${row.weekday}曜日です`);
  if (rows.filter((r) => r.day === row.day).length > 1) out.push("同じ日が2つあります");
  if (!row.main) out.push("主菜が読み取れませんでした");
  return out;
}

/** その月の給食を、読み直した内容で入れ替える（ほかの月はそのまま） */
export function mergeLunches(old: Record<string, Lunch>, rows: MenuRow[], year: number, month: number): Record<string, Lunch> {
  const prefix = toYmd(year, month, 1).slice(0, 8);
  const next = Object.fromEntries(Object.entries(old).filter(([d]) => !d.startsWith(prefix)));
  for (const r of rows) {
    const ymd = toYmd(year, month, r.day);
    if (isValidYmd(ymd)) next[ymd] = { main: r.main.trim(), sides: r.sides, soup: r.soup.trim(), kinds: r.kinds };
  }
  return next;
}
