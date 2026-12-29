// Gemini（Google の AI）を呼ぶ。サーバーだけで使う
// 混雑しているときは少し待ってやり直し、だめなら次のモデルに切り替える

/** 先に使うのは軽くて速いモデル（2026-12-29 の確認で、上の2つは約2秒。3つ目は混雑で 503 が多かった） */
const MODELS = ["gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-flash-latest"];
const WAITS_MS = [1500];
const ONE_CALL_MS = 25_000;
const RETRY_STATUS = [429, 500, 502, 503, 504];

export type GeminiErrorKind = "busy" | "quota" | "network" | "config" | "bad";
export class GeminiError extends Error {
  kind: GeminiErrorKind;
  constructor(kind: GeminiErrorKind) {
    super(kind);
    this.kind = kind;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 決まった形（JSON）で返事をもらう。deadline（時刻・ミリ秒）を過ぎたらあきらめる */
export async function askJson(prompt: string, schema: object, deadline: number): Promise<unknown> {
  // テストでは、にせのサーバーに向ける
  const base = process.env.GEMINI_API_URL || "https://generativelanguage.googleapis.com/v1beta/models";
  let last: GeminiErrorKind = "busy";
  for (const model of MODELS) {
    for (let n = 0; n <= WAITS_MS.length; n++) {
      const left = deadline - Date.now();
      if (left < 1000) throw new GeminiError(last);
      try {
        const res = await fetch(`${base}/${model}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature: 1 },
          }),
          signal: AbortSignal.timeout(Math.min(ONE_CALL_MS, left)),
        });
        if (res.ok) {
          const body = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
          const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
          try {
            return JSON.parse(text);
          } catch {
            last = "bad";
          }
        } else {
          console.error(`Gemini ${model} HTTP ${res.status}`);
          if ([400, 401, 403].includes(res.status)) throw new GeminiError("config");
          last = res.status === 429 ? "quota" : "busy";
          if (!RETRY_STATUS.includes(res.status)) break; // 404 など。次のモデルへ
          if (res.status === 429) break; // 使いすぎは待っても直らないことが多い。次のモデルへ
        }
      } catch (e) {
        if (e instanceof GeminiError) throw e;
        const timeout = e instanceof Error && e.name === "TimeoutError";
        last = timeout ? "busy" : "network";
        if (timeout) break;
      }
      if (n < WAITS_MS.length) await sleep(Math.min(WAITS_MS[n], Math.max(0, deadline - Date.now())));
    }
  }
  throw new GeminiError(last);
}

export const GEMINI_MESSAGE: Record<GeminiErrorKind, string> = {
  busy: "AI が混み合っています → 1分ほど待って、もう一度押してください",
  quota: "AI の無料で使える回数を使い切りました → 少し待つか、明日もう一度試してください",
  network: "サーバーから AI につながりませんでした → 少し待って、もう一度押してください",
  config: "AI の鍵が使えません → Vercel の環境変数 GEMINI_API_KEY を確かめてください",
  bad: "AI の返事を読み取れませんでした → もう一度押してください",
};
