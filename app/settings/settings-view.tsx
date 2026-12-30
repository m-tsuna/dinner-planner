"use client";

// 設定：案の前提（人数・年齢・苦手なもの）と合言葉
import { useState } from "react";
import { LoginBox } from "@/components/login-box";
import { Card, ErrorNote, INPUT, PageHeader } from "@/components/ui";
import { useAppData, useLeaveCount } from "@/components/use-app-data";
import { MAX_NOTE } from "@/lib/config";
import { clearSuggestions } from "@/lib/session";
import { update } from "@/lib/storage";
import type { Settings } from "@/lib/types";

export function SettingsView() {
  const { data, saveError } = useAppData();
  const leave = useLeaveCount();
  const [loggedIn, setLoggedIn] = useState(false);
  const s = data.settings;
  // 前提が変わったら、前の前提で出した案は消す
  const set = (c: Partial<Settings>) =>
    update((now) => ({ settings: { ...now.settings, ...c }, session: clearSuggestions(now.session) }));

  return (
    <>
      <PageHeader title="設定" sub="変えると、すぐに保存されます" />
      <main className="space-y-4 px-4">
        {saveError && <ErrorNote>{saveError}</ErrorNote>}
        <Card className="space-y-4">
          <h2 className="text-lg font-bold">家族</h2>
          <div className="flex gap-3">
            <label className="flex-1 font-bold">食べる人数
              <select value={s.people} onChange={(e) => set({ people: Number(e.target.value) })} className={`${INPUT} mt-1`}>
                {Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}人</option>)}
              </select>
            </label>
            <label className="flex-1 font-bold">子どもの年齢
              <select value={s.childAge} onChange={(e) => set({ childAge: Number(e.target.value) })} className={`${INPUT} mt-1`}>
                {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}歳</option>)}
              </select>
            </label>
          </div>
        </Card>
        <Card>
          <label className="block font-bold">苦手なもの <span className="text-sm font-medium text-sub">（なくてもよい）</span>
            <input value={s.dislikes} maxLength={MAX_NOTE} placeholder="例：なす、きのこ" onChange={(e) => set({ dislikes: e.target.value })} className={`${INPUT} mt-1 font-normal`} />
          </label>
        </Card>
        {loggedIn ? <Card><p role="status" className="font-bold">合言葉を確かめました。案を出せます</p></Card> : <LoginBox key={leave} onDone={() => setLoggedIn(true)} />}
      </main>
    </>
  );
}
