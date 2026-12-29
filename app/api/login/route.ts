// 合言葉を確かめて、ログインした印（Cookie）を置く
import { NextResponse } from "next/server";
import { checkPassword, COOKIE_NAME, LOGIN_DAYS, makeToken, missingEnv } from "@/lib/auth";

const WRONG_WAIT_MS = 1000; // 総当たりで試しにくくする

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  const missing = missingEnv();
  if (missing) return NextResponse.json({ message: `設定が足りません（${missing}）→ サーバーの環境変数に入れてください` }, { status: 500 });
  const password = typeof body?.password === "string" ? body.password.trim().slice(0, 200) : "";
  if (!password || !checkPassword(password)) {
    await new Promise((r) => setTimeout(r, WRONG_WAIT_MS));
    return NextResponse.json({ message: "合言葉が違います → 大文字・小文字を確かめて、もう一度入れてください" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_NAME, makeToken(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: LOGIN_DAYS * 86_400 });
  return res;
}
