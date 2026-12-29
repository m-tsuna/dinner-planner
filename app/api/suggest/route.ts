// 夕飯の案を作る。AI の答えはプログラムで確かめ、決まりに合う案だけを返す
import { NextResponse, type NextRequest } from "next/server";
import { checkToken, COOKIE_NAME, missingEnv } from "@/lib/auth";
import { MAX_ITEMS, MAX_NAME, SHOW_COUNT } from "@/lib/config";
import { askJson, GEMINI_MESSAGE, GeminiError } from "@/lib/gemini";
import { readLunch, readSettings } from "@/lib/storage";
import { buildPrompt, pickGood, readSuggestions } from "@/lib/suggest";
import { DISH_KINDS, type Suggestion, type SuggestRequest } from "@/lib/types";

export const maxDuration = 60;
const LIMIT_MS = 50_000;
const ROUNDS = 3; // 3つに足りないとき、頼み直す回数の上限

const SCHEMA = {
  type: "OBJECT",
  properties: {
    dishes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          kind: { type: "STRING", enum: [...DISH_KINDS] },
          ingredients: { type: "ARRAY", items: { type: "STRING" } },
          note: { type: "STRING" },
        },
        required: ["name", "kind", "ingredients", "note"],
      },
    },
  },
  required: ["dishes"],
};

const names = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim().slice(0, MAX_NAME + 10)).slice(-MAX_ITEMS) : [];

export async function POST(request: NextRequest) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const missing = missingEnv();
  if (missing) return NextResponse.json({ message: `設定が足りません（${missing}）→ サーバーの環境変数に入れてください` }, { status: 500 });
  if (!checkToken(token)) return NextResponse.json({ message: "合言葉を入れてください", login: true }, { status: 401 });

  const protein = typeof body?.protein === "string" ? body.protein.trim().slice(0, MAX_NAME) : "";
  if (!body || !protein) return NextResponse.json({ message: "メインの食材を1つ選んでください" }, { status: 400 });
  const req: SuggestRequest = {
    protein,
    vegetables: names(body.vegetables),
    lunch: readLunch(body.lunch),
    recent: names(body.recent),
    shown: names(body.shown),
    settings: readSettings(body.settings),
  };

  const deadline = Date.now() + LIMIT_MS;
  let good: Suggestion[] = [];
  const rejected: string[] = [];
  try {
    for (let round = 0; round < ROUNDS && good.length < SHOW_COUNT; round++) {
      const found = readSuggestions(await askJson(buildPrompt({ ...req, shown: [...req.shown, ...good.map((g) => g.name), ...rejected] }), SCHEMA, deadline));
      good = pickGood(found, req, good);
      rejected.push(...found.map((f) => f.name).filter((n) => !good.some((g) => g.name === n)));
    }
  } catch (e) {
    const kind = e instanceof GeminiError ? e.kind : "bad";
    if (!(e instanceof GeminiError)) console.error("案を作る途中のエラー:", e);
    // 途中まで合格した案があれば、それを見せる
    if (!good.length) return NextResponse.json({ message: GEMINI_MESSAGE[kind] }, { status: 503 });
  }
  if (!good.length) {
    return NextResponse.json({ message: "条件に合う案が見つかりませんでした → メインの食材を変えるか、使いたい野菜を減らしてください" }, { status: 422 });
  }
  return NextResponse.json({ suggestions: good });
}
