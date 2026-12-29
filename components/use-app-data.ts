"use client";

// 保存したデータを画面で使うための部品。localStorage はブラウザにしか無いので、呼ぶ画面は <Suspense> で包む
import { use, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { browser } from "react-dom";
import { dinnerDate } from "@/lib/dates";
import { getData, getSaveError, subscribe } from "@/lib/storage";

export function useAppData() {
  use(browser("データは端末の localStorage にだけ保存しているため"));
  const data = useSyncExternalStore(subscribe, getData, getData);
  const saveError = useSyncExternalStore(subscribe, getSaveError, getSaveError);
  return { data, saveError };
}

function onReturn(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  window.addEventListener("focus", listener);
  return () => {
    document.removeEventListener("visibilitychange", listener);
    window.removeEventListener("focus", listener);
  };
}
const getDinnerDate = () => dinnerDate();

/** 夕飯を決める日（ふつうは明日）。開いたまま日をまたいでも、戻ってきたときに新しくなる */
export function useDinnerDate(): string {
  return useSyncExternalStore(onReturn, getDinnerDate, getDinnerDate);
}

/** 画面を離れるたびに変わる番号。key に使うと、戻ったとき入れかけが空になる（Next.js は離れた画面の入力を残すため） */
export function useLeaveCount(): number {
  const [count, setCount] = useState(0);
  useLayoutEffect(() => () => setCount((n) => n + 1), []);
  return count;
}
