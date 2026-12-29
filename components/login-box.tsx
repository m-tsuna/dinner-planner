"use client";

import { useState } from "react";
import { BTN_MAIN, Card, ErrorNote, INPUT } from "./ui";

const OFFLINE = "インターネットにつながりませんでした → 電波を確かめて、もう一度押してください";

/** 合言葉を入れる枠。合言葉そのものは iPhone に保存しない */
export function LoginBox({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  function send() {
    setSending(true);
    setError("");
    fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) })
      .then(async (res) => {
        if (res.ok) {
          setPassword("");
          onDone();
        } else setError(((await res.json().catch(() => null)) as { message?: string } | null)?.message ?? "うまくいきませんでした → もう一度押してください");
      })
      .catch(() => setError(OFFLINE))
      .finally(() => setSending(false));
  }

  return (
    <Card className="space-y-3 border-2 border-mustard">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (password && !sending) send();
        }}
      >
        <label className="block font-bold">
          合言葉（この iPhone で最初に1回だけ）
          <input type="password" autoComplete="current-password" autoCapitalize="none" value={password} onChange={(e) => setPassword(e.target.value)} className={`${INPUT} mt-2 font-normal`} />
        </label>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button type="submit" disabled={!password || sending} className={`${BTN_MAIN} w-full`}>
          {sending ? "確かめています…" : "合言葉を送る"}
        </button>
      </form>
    </Card>
  );
}
