"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Login() {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const r = await fetch("/api/login", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: pw }),
    });
    setBusy(false);
    if (r.ok) { router.replace("/"); router.refresh(); }
    else setErr((await r.json()).error ?? "로그인 실패");
  }

  return (
    <main className="min-h-dvh flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-xs space-y-3">
        <h1 className="text-2xl font-bold text-center">🌱 농사일지</h1>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)}
          placeholder="비밀번호" autoFocus
          className="w-full rounded-xl border px-4 py-3 text-lg" />
        {err && <p className="text-red-600 text-sm">{err}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-green-700 text-white py-3 text-lg disabled:opacity-50">
          {busy ? "확인 중…" : "들어가기"}
        </button>
      </form>
    </main>
  );
}
