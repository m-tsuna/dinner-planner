// 画面で共通に使う見た目
import type { ReactNode } from "react";
import { HeaderIllust } from "./illust/header";

export const BTN = "min-h-12 rounded-full px-5 font-bold transition active:scale-[0.98] disabled:opacity-45";
export const BTN_MAIN = `${BTN} bg-terra-deep text-white`;
export const BTN_SUB = `${BTN} border-2 border-terra bg-white text-terra-deep`;
export const INPUT = "min-h-12 w-full rounded-2xl border-2 border-line bg-white px-4 outline-none focus:border-terra";

/** 画面の上の帯。下の端をゆるい波にする */
export function PageHeader({ title, sub }: { title: string; sub?: ReactNode }) {
  return (
    <header className="relative mb-2 bg-terra pt-[env(safe-area-inset-top)] text-white">
      <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-1">
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          {sub && <p className="mt-0.5 text-sm font-bold">{sub}</p>}
        </div>
        <HeaderIllust className="h-16 w-24 shrink-0" />
      </div>
      <svg aria-hidden viewBox="0 0 390 24" preserveAspectRatio="none" className="block h-6 w-full">
        <path d="M0 10 C70 30 130 22 200 10 S330 0 390 16 V25 H0 Z" fill="var(--color-paper)" />
      </svg>
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl bg-card p-4 shadow-[0_2px_10px_rgba(120,80,50,0.10)] ${className}`}>{children}</section>;
}

/** うまくいかなかったときの知らせ */
export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-2xl border-2 border-terra bg-terra-soft px-4 py-3 text-sm font-bold text-terra-deep">
      {children}
    </p>
  );
}

export function Loading() {
  return <p className="p-10 text-center text-sub">読み込み中…</p>;
}
