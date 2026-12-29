// 合言葉と、ログインした印（署名付きの Cookie）。サーバーだけで使う
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE_NAME = "dinner_login";
export const LOGIN_DAYS = 365;

/** 長さの違いから推測されないよう、同じ長さの値に直してから比べる */
function same(a: string, b: string): boolean {
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(a), h(b));
}

/** 足りない環境変数の名前。そろっていれば null */
export function missingEnv(): string | null {
  return ["APP_PASSWORD", "SESSION_SECRET", "GEMINI_API_KEY"].find((k) => !process.env[k]) ?? null;
}

export function checkPassword(input: string): boolean {
  const p = process.env.APP_PASSWORD?.trim(); // 入れるときに付いた改行などは無視する
  return !!p && same(input, p);
}

// 合言葉を変えたら前のログインが無効になるよう、合言葉も署名に入れる
function sign(expires: string): string {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "").update(`${expires}:${process.env.APP_PASSWORD ?? ""}`).digest("hex");
}

export function makeToken(now = Date.now()): string {
  const expires = String(now + LOGIN_DAYS * 86_400_000);
  return `${expires}.${sign(expires)}`;
}

export function checkToken(token: string | undefined, now = Date.now()): boolean {
  if (!token || missingEnv()) return false;
  const [expires, mark] = token.split(".");
  return !!mark && Number(expires) > now && same(mark, sign(expires));
}
