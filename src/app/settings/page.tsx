"use client";
import { useState } from "react";
import Link from "next/link";

export default function Settings() {
  const [msg, setMsg] = useState<React.ReactNode>("");
  const [busy, setBusy] = useState(false);

  async function test() {
    setBusy(true); setMsg("노션에 테스트 페이지 만드는 중…");
    const r = await fetch("/api/notion/test", { method: "POST" });
    const j = await r.json();
    setBusy(false);
    setMsg(j.ok
      ? <>✅ 연결 성공! <a className="underline" href={j.url} target="_blank">노션에서 보기</a></>
      : <>❌ 실패: {j.error}</>);
  }

  return (
    <main className="mx-auto max-w-md p-4 space-y-4">
      <Link href="/" className="text-green-800">← 일지 쓰기</Link>
      <h1 className="text-xl font-bold">설정</h1>
      <button onClick={test} disabled={busy}
        className="w-full rounded-xl bg-green-700 text-white py-3 disabled:opacity-50">노션 연결 테스트</button>
      {msg && <p className="rounded-xl bg-gray-100 p-3">{msg}</p>}
    </main>
  );
}
