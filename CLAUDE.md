# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 概要

前日の夜に、保育園の給食とかぶらない「明日の夕飯」を決める Web アプリ（講座「オリジナルシステム②」）。使う人は本人1人、iPhone でホーム画面に追加して使う。

- 仕様のおおもとは `requirements.md`。機能は F-01〜F-10、受け入れテストは T1〜T14 の番号で呼ぶ
- 流れ：月に1回、献立表の PDF を読み込む → 毎晩、食材を選ぶ → AI の案3つから決める → 「今夜、冷蔵庫へ」

## 進捗

- いま：MVP（F-01〜F-08）を公開済み（2026-12-30）https://dinner-planner-pearl.vercel.app ／ GitHub m-tsuna/dinner-planner
- iPhone の実機で確認済み（T9 も合格、2026-12-30）。main に push すると Vercel が自動で公開する
- 記事も公開し、課題は完了（2026-12-30）
- 次：T14（ふだんの夜に使い、2分くらいで決まるか確かめる）。発展アイデアは「買い物リストを出す」
- 細かい経緯と記事の材料は `作業記録.md`（GitHub には載せない）

## 使う技術

- Next.js 16.5（App Router・Cache Components）／TypeScript／Tailwind CSS 4／pdfjs-dist／Gemini API／Vercel
- Next.js 16.5 は古い知識と違う。書く前に @AGENTS.md のとおり `node_modules/next/dist/docs/` を読む

## 動かし方（コマンド）

- `npm run dev` 開発サーバー／`npm run build` ビルド／`npm run lint` Lint
- `npm run test:unit` 計算の部品のテスト。1つだけなら `node --test --test-name-pattern="献立" tests/unit/lib.test.ts`
- `npm run test:e2e` 画面の受け入れテスト（先に build。にせの Gemini を使うので無料枠は減らない）。`SHOTS=フォルダ` を付けると画面の画像を残す
- `.env.local` に `GEMINI_API_KEY`・`APP_PASSWORD`・`SESSION_SECRET`（見本は `.env.example`）

## 全体の作り

- **献立表**：`components/read-pdf.ts`（ブラウザで PDF の文字と位置を取り出す）→ `lib/menu-pdf.ts`（見出しの位置で列、曜日の位置で行に分ける）→ `app/menu/` で本人が確かめて保存。**AI も通信も使わない**
- **案**：`app/dinner-view.tsx` → `POST /api/suggest` → `lib/gemini.ts`（6つ頼む。混雑なら次のモデルへ）→ `lib/suggest.ts` の `pickGood` が確かめ、合格した3つだけ返す。足りなければ頼み直す
- **保存**：`lib/storage.ts` の `update()` だけが localStorage に書く。読むときは `sanitize()` で壊れた項目だけ外す。画面は `useAppData()` で読み、`<Suspense>` で包む
- **日付**：`lib/dates.ts` の `dinnerDate()`。夜0時〜4時は「前の日の夜」の続きとして、その日の夕飯を決める
- **合言葉**：`/api/login` が署名付きの Cookie を置く。合言葉を変えると、前のログインは無効になる
- `lib/` はテストで Node が直接読むので、中の import は `./dates.ts` のように拡張子まで書く

## このプロジェクトの決まり

- アレルギーは扱わない（本人が把握して除去する。2026-12-30 に機能を外した）。案の数が3つに届かないときは、少ないまま出す
- **本物の献立表・園の名前を GitHub に載せない**。`private/` に置く。テスト・例・画像は、にせの献立（`tests/fake-menu.mjs`）を使う
- AI に送ってよいのは、献立・食材・人数・年齢・苦手なものだけ。名前と園名は送らない
- 決めた夕飯は1日に1つ。「元に戻す」はその日の分だけを消す
- 食材・日・設定を変えたら、前の条件で出した案は消し、待っている途中の返事も使わない
- 画面を離れたら入れかけを空にする（`useLeaveCount()` を key に使う。Cache Components は離れた画面の入力を残すため）
- コピーは押したその場で行う。await のあとだと iPhone が断る

## 見た目のルール

- 色は `app/globals.css` の `@theme` の名前を使う（くすんだオレンジ・生成り・こげ茶・黄色）
- 絵は `components/illust/` のオリジナルの SVG。細いペンの線と、ずれた淡い色。絵文字と料理の写真は使わない
- 押す部品は高さ 44px 以上。入力欄の文字は 16px 以上（iPhone が勝手に拡大するため）

## Git の流れ

- 最初の公開は main に直接。そのあとは `feature/〇〇` ブランチ → PR → `/code-review` → 本人の OK → マージ
