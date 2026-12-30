# あしたの夕飯（dinner-planner）

公開 URL（使うには合言葉が要ります）：
https://dinner-planner-pearl.vercel.app

保育園の給食とかぶらない「明日の夕飯」を、前日の夜にすばやく決めるための Web アプリです。

<img src="docs/screenshot.png" alt="給食を見て食材を選び、夕飯の案が出た画面（にせの献立）" width="300">

## 何をするものか

- **献立表の読み込み**：月に1回、園の献立表の PDF を選ぶと、日ごとの主菜・副菜・汁物に分けて保存します
- **明日の給食の表示**：開くと、明日の給食が出ます
- **夕飯の案**：メインの食材と使いたい野菜を選ぶと、給食や最近の夕飯と似ていない、子どもが食べやすい案を3つ出します
- **インスタで探す**：検索の言葉をコピーして、インスタの検索画面を開きます
- **解凍のお知らせ**：決めると「今夜、〇〇を冷蔵庫へ」と出ます

> アレルギーの確認はしません。案の材料は AI が考えたものなので、必要な人は自分で確かめてください。

## 使う技術

- Next.js 16（App Router）／TypeScript／Tailwind CSS
- pdf.js（PDF の文字を読む）／Gemini API（夕飯の案）
- Vercel（公開）／puppeteer（画面の自動テスト）

## 個人情報の扱い

- 献立表の PDF はブラウザの中だけで読み取り、外に送りません
- 献立・設定・決めた料理は、使っている端末の中（localStorage）にだけ保存します
- 案を出すときは、その日の献立、食材、人数、子どもの年齢、苦手なもの、最近の料理名を Gemini に送ります。無料枠では、送った内容が Google のサービス改善に使われることがあります

## 事前準備

- Node.js 24
- Gemini API の鍵（[Google AI Studio](https://aistudio.google.com/apikey) で作れます）

## 使い方（手元で動かす）

```bash
npm install
cp .env.example .env.local   # 中に3つの値を書く
npm run dev                  # http://localhost:3000 を開く
```

### 秘密ファイルの用意の仕方

`.env.local` に次の3つを書きます。このファイルは GitHub に載せません。公開先では、同じ名前の環境変数に入れます。

| 名前 | 中身 |
|---|---|
| `GEMINI_API_KEY` | Gemini API の鍵 |
| `APP_PASSWORD` | アプリを使うための合言葉（自分で決める） |
| `SESSION_SECRET` | 長いでたらめな文字（`openssl rand -hex 32` で作る） |

## 献立表の PDF について

「日・曜・昼食・おやつ・血や肉となる…」の列が並ぶ表に対応しています。写真や、紙をスキャンした PDF は読めません。

## テスト

```bash
npm run test:unit                   # 計算の部品
npm run build && npm run test:e2e   # 画面（Mac の Google Chrome を使う）
```

テストの献立と家族は、すべてにせのデータです。

くわしい仕様は [requirements.md](requirements.md) にあります。
