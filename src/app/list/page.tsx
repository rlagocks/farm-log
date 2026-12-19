"use client";
import { useCallback, useEffect, useState } from "react";
import { api, inputCls } from "@/components/ui";
import type { Crop, JournalItem, Zone } from "@/lib/farm";
import { NUMBER_FIELDS, WORK_TYPES } from "@/lib/types";

type Page = { items: JournalItem[]; next: string | null };
const ymd = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
const RANGES = [
  { id: "all", label: "전체" },
  { id: "month", label: "이번 달" },
  { id: "30", label: "최근 30일" },
  { id: "year", label: "올해" },
  { id: "custom", label: "직접" },
] as const;

function rangeDates(id: string): { from: string; to: string } {
  const now = new Date(); const t = ymd(now);
  if (id === "month") return { from: t.slice(0, 8) + "01", to: "" };
  if (id === "year") return { from: t.slice(0, 5) + "01-01", to: "" };
  if (id === "30") return { from: ymd(new Date(now.getTime() - 29 * 864e5)), to: "" };
  return { from: "", to: "" };
}

export default function List() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [range, setRange] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [zone, setZone] = useState("");
  const [crop, setCrop] = useState("");
  const [work, setWork] = useState("");
  const [items, setItems] = useState<JournalItem[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([api<Zone[]>("/api/zones"), api<Crop[]>("/api/crops")])
      .then(([z, c]) => { setZones(z); setCrops(c); })
      .catch((e) => setErr(String(e)));
  }, []);

  const query = useCallback((cursor?: string) => {
    const q = new URLSearchParams();
    const r = range === "custom" ? { from, to } : rangeDates(range);
    if (r.from) q.set("from", r.from);
    if (r.to) q.set("to", r.to);
    if (zone) q.set("zone", zone);
    if (crop) q.set("crop", crop);
    if (work) q.set("work", work);
    if (cursor) q.set("cursor", cursor);
    return api<Page>(`/api/journal?${q}`);
  }, [range, from, to, zone, crop, work]);

  useEffect(() => {
    let alive = true;
    setLoading(true); // eslint-disable-line react-hooks/set-state-in-effect
    query().then((p) => { if (alive) { setItems(p.items); setNext(p.next); setErr(""); } })
      .catch((e) => alive && setErr(e instanceof Error ? e.message : String(e)))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [query]);

  async function more() {
    if (!next) return;
    setLoading(true);
    try { const p = await query(next); setItems((x) => [...(x ?? []), ...p.items]); setNext(p.next); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }

  const zn = (id: string) => zones.find((z) => z.id === id)?.name;
  const cn = (id: string) => crops.find((c) => c.id === id)?.name;
  const sel = "rounded-xl border bg-white px-2 py-2 text-sm min-w-0";
  const filtered = range !== "all" || zone || crop || work;

  return (
    <main className="mx-auto w-full max-w-md p-4 space-y-3">
      <div className="flex gap-1.5 overflow-x-auto">
        {RANGES.map((r) => (
          <button key={r.id} onClick={() => setRange(r.id)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${range === r.id ? "bg-green-700 text-white border-green-700" : "bg-white"}`}>
            {r.label}
          </button>
        ))}
      </div>
      {range === "custom" && (
        <div className="flex items-center gap-2">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls} />
          <span>~</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inputCls} />
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        <select value={zone} onChange={(e) => setZone(e.target.value)} className={sel}>
          <option value="">구역 전체</option>
          {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
        <select value={crop} onChange={(e) => setCrop(e.target.value)} className={sel}>
          <option value="">작물 전체</option>
          {crops.map((c) => <option key={c.id} value={c.id}>{c.name}{c.variety ? `(${c.variety})` : ""}</option>)}
        </select>
        <select value={work} onChange={(e) => setWork(e.target.value)} className={sel}>
          <option value="">작업 전체</option>
          {WORK_TYPES.map((w) => <option key={w}>{w}</option>)}
        </select>
      </div>
      {filtered && <button onClick={() => { setRange("all"); setZone(""); setCrop(""); setWork(""); }} className="text-sm text-gray-500">필터 지우기</button>}

      {err && <p className="rounded-xl bg-red-50 p-3 text-red-700">{err}</p>}
      {items === null ? <p className="text-gray-500">불러오는 중…</p> : items.length === 0 ? (
        <p className="py-10 text-center text-gray-500">{filtered ? "조건에 맞는 일지가 없어요" : "아직 쓴 일지가 없어요"}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((j) => {
            const numText = NUMBER_FIELDS.filter((f) => j.nums[f.key] != null)
              .map((f) => `${f.label} ${j.nums[f.key]!.toLocaleString()}${f.unit}`).join(" · ");
            const where = [...j.zoneIds.map(zn), ...j.cropIds.map(cn)].filter(Boolean).join(" · ");
            return (
              <li key={j.id}>
                <a href={j.url} target="_blank" rel="noreferrer" className="flex gap-3 rounded-xl border bg-white p-3">
                  {j.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={j.photo} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                  ) : <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-2xl">📒</div>}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-gray-500">{j.date}{j.weather && ` · ${j.weather}`}{j.photoCount > 1 && ` · 사진 ${j.photoCount}`}</div>
                    <div className="truncate font-semibold">{j.title || "(제목 없음)"}</div>
                    {where && <div className="truncate text-sm text-green-800">{where}</div>}
                    {j.works.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {j.works.map((w) => <span key={w} className="rounded bg-green-50 px-1.5 text-xs text-green-800">{w}</span>)}
                      </div>
                    )}
                    {numText && <div className="mt-1 truncate text-xs text-gray-500">{numText}</div>}
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {next && <button onClick={more} disabled={loading} className="w-full rounded-xl border bg-white py-3 disabled:opacity-50">{loading ? "불러오는 중…" : "더 보기"}</button>}
      {items !== null && loading && !next && <p className="text-center text-sm text-gray-400">불러오는 중…</p>}
    </main>
  );
}
