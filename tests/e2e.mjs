// 受け入れテスト（requirements.md の T2〜T6・T8・T10・T11・T13）を、画面に出さない Chrome で行う
// 使い方：npm run build のあと  npm run test:e2e
// Gemini は、このファイルの中の「にせの Gemini」に差し替える（料金も無料枠も使わない）。献立も家族もにせのデータ
import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { menuHtml } from "./fake-menu.mjs";

const PORT = 3221;
const GEMINI_PORT = 3222;
const BASE = `http://localhost:${PORT}`;
const PASSWORD = "test-password";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SHOTS = process.env.SHOTS; // 画面の画像を残すフォルダ（なくてもよい）

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
let count = 0;
function check(name, ok, detail = "") {
  count++;
  if (!ok) failed++;
  console.log(`${ok ? "✅" : "❌"} ${name}${ok ? "" : `（${detail}）`}`);
}

// ----- にせの Gemini -----
let mode = "ok";
let calls = 0;
let lastPrompt = "";
const gemini = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", async () => {
    calls++;
    const n = calls;
    lastPrompt = JSON.parse(body).contents[0].parts[0].text;
    if (mode === "busy") return res.writeHead(503).end("{}");
    if (mode === "slow") await sleep(1500);
    const p = lastPrompt.match(/主役の食材は「(.+?)」/)[1];
    const dishes = mode === "wrong"
      ? ["A", "B", "C", "D", "E"].map((x) => ({ name: `ちくわの煮物${x}${n}`, kind: "simmer", ingredients: ["ちくわ"], note: "やわらかい" }))
      : (n % 2 ? ["ケチャップ炒め", "クリーム煮", "カレー炒め", "スープ", "チーズ焼き"] : ["みそ焼き", "甘辛煮", "塩炒め", "シチュー", "パン粉焼き"]).map((x, i) => ({ name: `${p}の${x}${n > 2 ? n : ""}`, kind: ["stirfry", "simmer", "stirfry", "soup", "bake"][i], ingredients: [p, "玉ねぎ", "しょうゆ"], note: "甘めの味で食べやすい" }));
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: mode === "broken" ? "{こわれた" : JSON.stringify({ dishes }) }] } }] }));
  });
});
await new Promise((r) => gemini.listen(GEMINI_PORT, r));

const server = spawn("node_modules/.bin/next", ["start", "-p", String(PORT)], {
  stdio: "ignore",
  env: { ...process.env, APP_PASSWORD: PASSWORD, SESSION_SECRET: "test-secret", GEMINI_API_KEY: "test", GEMINI_API_URL: `http://localhost:${GEMINI_PORT}` },
});
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dinner-e2e-"));
let browser;
process.on("exit", () => server.kill("SIGINT"));

try {
  for (let i = 0; i < 60; i++) {
    if (await fetch(BASE).then((r) => r.ok, () => false)) break;
    await sleep(200);
  }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: path.join(tmp, "p"), args: ["--disable-component-update", "--disable-background-networking", "--no-first-run"] });

  // ----- にせの献立表 -----
  const maker = await browser.newPage();
  const pdfPath = path.join(tmp, "menu.pdf");
  await maker.setContent(menuHtml());
  await maker.pdf({ path: pdfPath, preferCSSPageSize: true });
  const otherPath = path.join(tmp, "other.pdf");
  await maker.setContent("<p>遠足のお知らせ。持ち物はお弁当と水筒です。</p>");
  await maker.pdf({ path: otherPath });
  const noMonthPath = path.join(tmp, "nomonth.pdf");
  await maker.setContent(menuHtml({ title: "予定献立表（テスト）" }));
  await maker.pdf({ path: noMonthPath, preferCSSPageSize: true });
  const brokenPath = path.join(tmp, "broken.pdf");
  fs.writeFileSync(brokenPath, "これは PDF ではありません");
  await maker.close();

  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // 日時を決めた時刻にする（localStorage の __now を読む）。コピーした文も記録する
  await page.evaluateOnNewDocument(() => {
    const Real = Date;
    const now = () => Real.parse(localStorage.getItem("__now") ?? "2027-02-01T21:00:00+09:00");
    window.Date = class extends Real {
      constructor(...a) {
        if (a.length) super(...a);
        else super(now());
      }
      static now() { return now(); }
    };
    window.__copied = [];
    window.__clipboardOk = true;
    Object.defineProperty(navigator, "clipboard", { value: { writeText: (t) => (window.__clipboardOk ? (window.__copied.push(t), Promise.resolve()) : Promise.reject(new Error("no"))) } });
  });
  const text = () => page.evaluate(() => document.querySelector("main")?.innerText ?? "");
  const has = (t, ms = 8000) => page.waitForFunction((x) => document.querySelector("main")?.innerText.includes(x), { timeout: ms }, t).then(() => true, () => false);
  const open = async (p, now) => {
    if (now) await page.evaluate((n) => localStorage.setItem("__now", n), now);
    await page.goto(BASE + p, { waitUntil: "load" });
    await page.waitForSelector("main");
  };
  const press = async (label, nth = 0) => {
    const ok = await page.evaluate((l, n) => {
      const b = [...document.querySelectorAll("button, a")].filter((x) => x.checkVisibility() && (x.getAttribute("aria-label") === l || x.innerText.trim().startsWith(l)))[n];
      if (!b || b.disabled) return false;
      b.click();
      return true;
    }, label, nth);
    if (!ok) throw new Error(`「${label}」を押せません`);
    await sleep(80);
  };
  const shot = async (n) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${n}.png`), fullPage: true });
  const dishes = () => page.$$eval('section[aria-label="夕飯の案"] h4', (e) => e.map((x) => x.innerText));
  const pressed = () => page.$$eval('main button[aria-pressed="true"]', (e) => e.map((x) => x.innerText.split("\n")[0]));
  const marked = () => page.$$eval('[aria-label="メインの食材"] button', (e) => e.filter((x) => x.innerText.includes("給食と同じ")).map((x) => x.innerText.split("\n")[0]));
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("dinner-planner:v1") ?? "{}"));
  const choosePdf = async (p) => (await page.$('input[type="file"]')).uploadFile(p);

  // ----- 献立表 -----
  await page.goto(BASE + "/menu", { waitUntil: "load" });
  await page.waitForSelector('input[type="file"]');
  await choosePdf(otherPath);
  check("T11 献立表ではない PDF：理由が出る", await has("献立表を読み取れませんでした"));
  await choosePdf(brokenPath);
  check("T11 壊れた PDF：理由が出る", await has("PDF を開けませんでした"));
  check("T11 何も保存されない", !Object.keys((await stored()).lunches ?? {}).length);
  await choosePdf(pdfPath);
  check("F-01 7日分を読み取り、確認画面を出す", await has("7日分"), await text());
  await shot("menu-check");
  check("F-01 印の付いた日はない", !(await text()).includes("確かめてください："), await text());
  await page.goto(BASE + "/menu", { waitUntil: "load" });
  await page.waitForSelector('input[type="file"]');
  await choosePdf(noMonthPath);
  check("F-01 月が読めない PDF は、選ぶまで保存できない", (await has("何月の献立か読み取れませんでした")) && (await page.$$eval("button", (b) => b.some((x) => x.disabled && x.innerText.includes("月を選んでください")))));
  await press("やめる");
  await choosePdf(pdfPath);
  await has("7日分");
  await page.select('select[aria-label="月"]', "4");
  check("F-01 月を間違えると曜日の違いを知らせる", await has("曜日ですが"));
  await page.select('select[aria-label="月"]', "2");
  await press("3日");
  await page.type('main input[maxlength="120"]', "ゆで野菜、果物");
  await press("この内容で保存する");
  check("F-01 保存できる", await has("2月の献立（7日分）を保存しました"));
  const l = (await stored()).lunches;
  check("F-01 2日分の欄が両方に入り、直した副菜も入る", l["2027-02-01"].main === "鶏肉のみそ焼き" && l["2027-02-15"].soup === "すまし汁（豆腐）" && l["2027-02-03"].sides.join() === "ゆで野菜,果物", JSON.stringify(l));

  // ----- 給食の表示 -----
  await open("/", "2027-02-01T23:00:00+09:00");
  check("T2 夜23時は次の日", await has("2月2日（火）の夕飯"));
  check("T13 魚の日は鮭に印。汁物の行は出ない", (await marked()).join() === "鮭" && !(await text()).includes("汁物"), await text());
  await open("/", "2027-02-02T00:30:00+09:00");
  check("T2 夜0時半も同じ日", await has("2月2日（火）の夕飯"));
  await open("/", "2027-01-31T21:00:00+09:00");
  check("T4 鶏の日は鶏の3つに印", (await marked()).join() === "鶏もも,鶏ひき,手羽元", (await marked()).join());
  check("F-02 主菜・副菜・汁物が出る", /主菜\s*鶏肉のみそ焼き\s*副菜\s*ひじきの煮物\s*汁物\s*すまし汁/.test(await text()), await text());
  await open("/", "2027-02-02T21:00:00+09:00");
  check("T13 カレーの日は豚に印", (await marked()).join() === "豚こま,豚ひき", (await marked()).join());

  // ----- 案を出す -----
  await open("/", "2027-02-01T21:00:00+09:00");
  check("F-03 メインを選ぶまで押せない", await page.$$eval("button", (b) => b.some((x) => x.disabled && x.innerText.includes("メインの食材を選んでください"))));
  await press("豚こま");
  await press("玉ねぎ");
  await press("献立を考える");
  check("合言葉がまだなら聞く", await has("合言葉（この iPhone で"));
  await page.type('input[type="password"]', "wrong");
  await press("合言葉を送る");
  check("T10 合言葉の間違い：理由が出て、食材は残る", (await has("合言葉が違います")) && (await pressed()).join() === "豚こま,玉ねぎ", (await pressed()).join());
  await page.$eval('input[type="password"]', (i) => i.select());
  await page.type('input[type="password"]', PASSWORD);
  mode = "slow";
  await press("合言葉を送る");
  check("待っている間、進み具合が出る", await has("考えています"));
  check("T5 案が3つ出る", (await has("これにする")) && (await dishes()).length === 3, (await dishes()).join());
  mode = "ok";
  await shot("dinner");
  check("T5 給食と野菜を AI に伝えている", lastPrompt.includes("魚のフライ") && lastPrompt.includes("使いたい野菜：玉ねぎ"));
  const first = await dishes();
  await press("別の案を出す");
  await page.waitForFunction((f) => { const h = document.querySelector('section[aria-label="夕飯の案"] h4'); return h && h.innerText !== f; }, {}, first[0]);
  const second = await dishes();
  check("T6 前と違う3つが出て、前の案を避けるよう伝えている", second.length === 3 && !second.some((d) => first.includes(d)) && lastPrompt.includes(first[2]));

  // ----- インスタ・残る値 -----
  await page.evaluate(() => document.addEventListener("click", (e) => e.target.closest('a[target="_blank"]') && e.preventDefault()));
  await press("インスタで探す");
  check("T9 検索の言葉をコピーして知らせる", (await has("をコピーしました")) && (await page.evaluate(() => window.__copied[0])) === `${second[0]} 保育園`);
  await page.evaluate(() => (window.__clipboardOk = false));
  await press("インスタで探す", 1);
  check("T9 コピーできないときは文字を出す", await has("コピーできませんでした"));
  await page.reload({ waitUntil: "load" });
  await has("これにする");
  check("T9 開き直しても食材と案が残る", (await dishes()).join() === second.join() && (await pressed()).join() === "豚こま,玉ねぎ", (await dishes()).join());

  // ----- 決める -----
  await press("これにする");
  check("F-07 決めると解凍の知らせが出る", (await has("今夜、豚こまを冷蔵庫へ")) && (await text()).includes(second[0]));
  await shot("decided");
  await press("次の日"); // 選んだ食材はそのまま残る
  await press("献立を考える");
  await has("これにする");
  check("T8 決めた料理を避けるよう伝えている", lastPrompt.includes(`最近作った料理：${second[0]}`), lastPrompt);
  await press("前の日");
  await press("元に戻す");
  check("T8 元に戻すと記録が消え、選び直せる", Object.keys((await stored()).decisions).length === 0 && (await has("メインの食材（1つ）")));

  // ----- 食材を足す -----
  await press("メインの食材を足す");
  await page.type('input[aria-label="足す食材の名前"]', "ぶり");
  await press("足す");
  check("F-03 足した食材が選ばれ、魚の印も付く", (await pressed()).includes("ぶり") && (await marked()).join() === "鮭,ぶり", (await marked()).join());

  // ----- 設定・使えない案 -----
  await open("/settings");
  await page.type('input[placeholder="例：なす、きのこ"]', "なす");
  await shot("settings");
  await open("/");
  mode = "wrong";
  const before = calls;
  await press("献立を考える");
  check("選んだ食材を使わない案しか来なければ、理由を出す", (await has("条件に合う案が見つかりませんでした")) && (await dishes()).length === 0 && calls - before === 3, `${calls - before}回`);
  check("F-08 苦手なものを伝えている", lastPrompt.includes("苦手なもの：なす"));

  // ----- うまくいかないとき -----
  mode = "busy";
  await press("献立を考える");
  check("T10 混雑：やり直したあと理由が出て、食材は残る", (await has("AI が混み合っています", 30000)) && (await pressed()).join() === "ぶり,玉ねぎ", await text());
  mode = "ok";
  await page.setOfflineMode(true);
  await press("献立を考える");
  check("T10 圏外：理由が出て、食材は残る", (await has("インターネットにつながりませんでした")) && (await pressed()).join() === "ぶり,玉ねぎ");
  await page.setOfflineMode(false);
  mode = "slow";
  await press("献立を考える");
  await press("鮭");
  await sleep(2500);
  check("待っている間に食材を変えたら、前の返事は使わない", (await dishes()).length === 0 && (await pressed()).join() === "鮭,玉ねぎ", (await dishes()).join());
  mode = "ok";

  // ----- 待っている間に、別の画面で条件を変える -----
  const nav = async (href) => {
    await page.click(`nav a[href="${href}"]`);
    await page.waitForFunction((h) => location.pathname === h, {}, href);
    await sleep(300);
  };
  mode = "slow";
  await press("献立を考える");
  await nav("/settings");
  await page.select("main select", "5");
  await sleep(2200);
  await nav("/");
  check("待っている間に設定を変えたら、前の条件の案は出ない", (await has("待っている間に条件が変わった")) && !(await stored()).session.suggestions.length);
  mode = "ok";
  await press("献立を考える");
  await has("これにする");
  await nav("/menu");
  await press("見る・直す");
  await press("この内容で保存する");
  check("献立表を直したら、前の案は消えて食材は残る", !(await stored()).session.suggestions.length && (await stored()).session.protein === "鮭");

  // ----- 合言葉を確かめている間に食材を変える -----
  await page.deleteCookie({ name: "dinner_login", url: BASE });
  await open("/");
  await press("献立を考える");
  await has("合言葉（この iPhone で");
  await page.type('input[type="password"]', PASSWORD);
  await page.evaluate(() => { const f = window.fetch; window.fetch = async (...a) => { const r = await f(...a); if (String(a[0]).includes("login")) await new Promise((x) => setTimeout(x, 800)); return r; }; });
  await press("合言葉を送る");
  await press("豚ひき");
  await has("これにする");
  check("合言葉の途中で食材を変えたら、新しい食材の案が出る", lastPrompt.includes("「豚ひき」") && (await dishes())[0]?.startsWith("豚ひき"), (await dishes()).join());

  // ----- 過ぎた夜の知らせ -----
  await open("/", "2027-02-02T14:00:00+09:00");
  await press("前の日");
  await press("鮭");
  await press("献立を考える");
  await has("これにする");
  await press("これにする");
  check("今日の夕飯には「冷蔵庫へ」と出さない", (await has("使う食材：鮭")) && !(await text()).includes("冷蔵庫へ"));

  // ----- 日付が変わる・給食なし -----
  await open("/", "2027-02-06T21:00:00+09:00");
  check("T3 給食なしと出て、食材は新しく選ぶ", (await has("給食なし")) && (await pressed()).length === 0);
  await press("鮭");
  await press("献立を考える");
  check("T3 給食がなくても案が出る", await has("これにする"));
  await open("/", "2027-03-05T21:00:00+09:00");
  check("献立表がない月は知らせる", await has("3月の献立表がまだありません"));

  // ----- 間違えて登録した月を消す -----
  await open("/menu");
  await press("見る・直す");
  await press("1日");
  await page.waitForSelector("main input[maxlength='60']");
  await page.click("main input[maxlength='60']", { count: 3 });
  await page.keyboard.type("鮭の塩焼き");
  const kindsOn = await page.$$eval("main button[aria-pressed='true']", (b) => b.map((x) => x.innerText.trim()));
  check("主菜を直すと、主菜の種類も合わせて変わる", kindsOn.length === 1 && kindsOn[0].includes("魚"), kindsOn.join());
  await press("全部の日を外す");
  await press("2月の献立を消す");
  check("間違えて登録した月を消せる", (await has("2月の献立を消しました")) && !Object.keys((await stored()).lunches).length);

  // ----- 画面を移っても入れかけが残らない・見た目 -----
  await open("/settings");
  await page.type('input[type="password"]', "abc");
  await page.click('nav a[href="/menu"]');
  await page.waitForFunction(() => location.pathname === "/menu");
  await sleep(300);
  await page.click('nav a[href="/settings"]');
  await page.waitForFunction(() => location.pathname === "/settings");
  await sleep(300);
  check("合言葉の入れかけは、画面を離れると消える", (await page.evaluate(() => [...document.querySelectorAll('input[type="password"]')].filter((i) => i.checkVisibility()).map((i) => i.value).join())) === "");
  for (const p of ["/", "/menu", "/settings"]) {
    await open(p);
    check(`横にはみ出さない ${p}`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  check("画面のエラーなし", errors.length === 0, errors.join(" / "));

  // ----- 合言葉なしでは使えない -----
  const r = await fetch(`${BASE}/api/suggest`, { method: "POST", body: JSON.stringify({ protein: "鮭" }), headers: { cookie: `dinner_login=${Date.now() + 1e9}.abcd` } });
  check("にせの Cookie では案を出せない", r.status === 401);
} catch (e) {
  failed++;
  console.log("❌ 途中で止まりました：", e);
} finally {
  await browser?.close();
  server.kill("SIGINT");
  gemini.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`\n${count}件中 ${count - failed}件 成功`);
process.exit(failed ? 1 : 0);
