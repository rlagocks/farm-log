"use client";
import { useEffect, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api, inputCls } from "@/components/ui";
import type { Stats } from "@/lib/stats";
import { WORK_TYPES } from "@/lib/types";

// 차트 색 (색약 검사 통과한 순서 그대로, 작업 종류마다 고정)
const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const BLUE = SERIES[0];
const INK = "#191919", INK2 = "#666666", GRID = "#e7e7e7", AXIS = "#c2c2c2";
const workColor = (w: string) => SERIES[WORK_TYPES.indexOf(w as (typeof WORK_TYPES)[number])] ?? SERIES[7];

const fmt = (v: number) => v.toLocaleString("ko-KR", { maximumFractionDigits: 1 });
const compact = (v: number) =>
  Math.abs(v) >= 10000 ? new Intl.NumberFormat("ko-KR", { notation: "compact", maximumFractionDigits: 1 }).format(v) : fmt(v);
const won = (v: number) => `${fmt(v)}원`;

const axisProps = {
  tick: { fill: INK2, fontSize: 12 }, tickLine: false, axisLine: { stroke: AXIS },
} as const;

type TipRow = { color: string; name: string; value: string };
function Tip({ title, rows }: { title: string; rows: TipRow[] }) {
  return (
    <div className="rounded-lg border border-black/10 bg-white px-3 py-2 text-xs shadow-sm" style={{ color: INK }}>
      <div className="mb-1 font-semibold">{title}</div>
      {rows.length === 0 && <div style={{ color: INK2 }}>기록 없음</div>}
      {rows.map((r) => (
        <div key={r.name} className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: r.color }} />
          <span style={{ color: INK2 }}>{r.name}</span>
          <span className="ml-auto pl-3 font-semibold tabular-nums">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

type Table = { head: string[]; rows: (string | number)[][] };
function Card({ title, sub, table, children }: { title: string; sub?: string; table: Table; children: React.ReactNode }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className="rounded-2xl border bg-white p-4">
      <div className="mb-3 flex items-start gap-2">
        <div className="flex-1">
          <h2 className="font-bold" style={{ color: INK }}>{title}</h2>
          {sub && <p className="text-xs" style={{ color: INK2 }}>{sub}</p>}
        </div>
        <button onClick={() => setAsTable(!asTable)} className="shrink-0 rounded-full border px-2.5 py-1 text-xs" style={{ color: INK2 }}>
          {asTable ? "📊 차트" : "📋 표"}
        </button>
      </div>
      {asTable ? (
        <div className="max-h-80 overflow-auto">
          <table className="w-full text-sm tabular-nums">
            <thead><tr>{table.head.map((h, i) => (
              <th key={h} className={`border-b py-1.5 font-semibold ${i ? "text-right" : "text-left"}`} style={{ color: INK2 }}>{h}</th>
            ))}</tr></thead>
            <tbody>{table.rows.map((r, ri) => (
              <tr key={ri}>{r.map((c, i) => (
                <td key={i} className={`border-b border-gray-100 py-1.5 ${i ? "text-right" : ""}`}>{typeof c === "number" ? fmt(c) : c}</td>
              ))}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : children}
    </section>
  );
}

const Empty = ({ text }: { text: string }) => (
  <div className="flex h-40 items-center justify-center text-sm" style={{ color: INK2 }}>{text}</div>
);

export default function StatsPage() {
  const [year, setYear] = useState(0);
  const [cur, setCur] = useState(0);
  const [data, setData] = useState<Stats | null>(null);
  const [err, setErr] = useState("");
  const [by, setBy] = useState<"zone" | "crop">("crop");
  const [crop, setCrop] = useState("");

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { const y = new Date().getFullYear(); setCur(y); setYear(y); }, []);
  useEffect(() => {
    if (!year) return;
    let alive = true;
    api<Stats>(`/api/stats?year=${year}`)
      .then((d) => { if (alive) { setData(d); setErr(""); } })
      .catch((e) => alive && setErr(e.message));
    return () => { alive = false; };
  }, [year]);

  const years = cur ? [0, 1, 2, 3].map((i) => cur - i) : [];
  const loading = !data || data.year !== year;

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pb-16">
      <div className="flex items-center gap-2">
        <h1 className="flex-1 text-xl font-bold">📊 통계</h1>
        <select value={year || ""} onChange={(e) => setYear(Number(e.target.value))} className={`${inputCls} !w-auto`} aria-label="연도">
          {years.map((y) => <option key={y} value={y}>{y}년</option>)}
        </select>
      </div>
      {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      {loading && !err && <p className="text-sm text-gray-500">불러오는 중…</p>}
      {data && !loading && <Body data={data} by={by} setBy={setBy} crop={crop} setCrop={setCrop} />}
    </main>
  );
}

function Body({ data, by, setBy, crop, setCrop }: {
  data: Stats; by: "zone" | "crop"; setBy: (v: "zone" | "crop") => void; crop: string; setCrop: (v: string) => void;
}) {
  const t = data.totals;
  const months = data.months.map((m) => ({ ...m, label: `${m.month}월`, ...m.works }));
  const usedWorks = WORK_TYPES.filter((w) => data.months.some((m) => (m.works[w] ?? 0) > 0));
  const harvest = by === "zone" ? data.harvestByZone : data.harvestByCrop;
  const cropOk = crop && data.cropMonths[crop];
  const trend = (cropOk ? data.cropMonths[crop] : data.months).map((m) => ({ label: `${m.month}월`, water: m.water, fert: m.fert }));
  const trendName = cropOk ? data.crops.find((c) => c.id === crop)?.name ?? "" : "전체";
  const hasTrendW = trend.some((r) => r.water > 0), hasTrendF = trend.some((r) => r.fert > 0);

  const tiles = [
    { label: "일지", value: `${fmt(t.count)}건` },
    { label: "작업시간", value: `${fmt(t.hours)}시간` },
    { label: "수확량", value: `${fmt(t.harvest)}kg` },
    { label: "비용", value: won(t.cost) },
  ];

  if (t.count === 0) return <Empty text={`${data.year}년에 쓴 일지가 없어요`} />;

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {tiles.map((x) => (
          <div key={x.label} className="rounded-2xl border bg-white p-3">
            <div className="text-xs" style={{ color: INK2 }}>{x.label}</div>
            <div className="mt-0.5 text-xl font-semibold" style={{ color: INK }}>{x.value}</div>
          </div>
        ))}
      </div>

      {/* 1. 월별 작업 종류 횟수 */}
      <Card title="월별 작업 횟수" sub="작업 종류별로 쌓아서 보여줘요"
        table={{ head: ["월", ...usedWorks, "합계"], rows: data.months.map((m) => [`${m.month}월`, ...usedWorks.map((w) => m.works[w] ?? 0), usedWorks.reduce((s, w) => s + (m.works[w] ?? 0), 0)]) }}>
        <div className="mb-2 flex flex-wrap gap-x-3 gap-y-1 text-xs" style={{ color: INK2 }}>
          {usedWorks.map((w) => (
            <span key={w} className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: workColor(w) }} />{w}</span>
          ))}
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={months} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" {...axisProps} interval={0} tick={{ fill: INK2, fontSize: 10 }} />
            <YAxis allowDecimals={false} {...axisProps} axisLine={false} />
            <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={({ active, label }) => {
              if (!active) return null;
              const m = data.months[Number(String(label).replace("월", "")) - 1];
              return <Tip title={String(label)} rows={usedWorks.filter((w) => m.works[w]).map((w) => ({ color: workColor(w), name: w, value: `${m.works[w]}회` }))} />;
            }} />
            {usedWorks.map((w) => (
              <Bar key={w} dataKey={w} stackId="w" fill={workColor(w)} stroke="#fff" strokeWidth={2} barSize={20} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* 2. 누적 수확량 */}
      <Card title="누적 수확량" sub={`${data.year}년 합계 · 여러 곳을 고른 일지는 똑같이 나눠 계산`}
        table={{ head: [by === "zone" ? "구역" : "작물", "수확량(kg)"], rows: harvest.map((h) => [h.name, h.value]) }}>
        <div className="mb-2 flex gap-2 text-sm">
          {(["crop", "zone"] as const).map((k) => (
            <button key={k} onClick={() => setBy(k)}
              className={`rounded-full border px-3 py-1 ${by === k ? "border-green-700 bg-green-700 text-white" : "bg-white"}`}>
              {k === "crop" ? "작물별" : "구역별"}
            </button>
          ))}
        </div>
        {harvest.length === 0 ? <Empty text="수확량을 적은 일지가 없어요" /> : (
          <ResponsiveContainer width="100%" height={Math.max(120, harvest.length * 36 + 20)}>
            <BarChart data={harvest} layout="vertical" margin={{ top: 0, right: 48, left: 0, bottom: 0 }}>
              <CartesianGrid horizontal={false} stroke={GRID} />
              <XAxis type="number" {...axisProps} tickFormatter={compact} />
              <YAxis type="category" dataKey="name" width={88} {...axisProps} tick={{ fill: INK, fontSize: 12 }} />
              <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={({ active, payload }) => {
                const p = active && payload?.[0]?.payload as { name: string; value: number } | undefined;
                return p ? <Tip title={p.name} rows={[{ color: BLUE, name: "수확량", value: `${fmt(p.value)}kg` }]} /> : null;
              }} />
              <Bar dataKey="value" fill={BLUE} barSize={18} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                <LabelList dataKey="value" position="right" formatter={(v: unknown) => `${fmt(Number(v))}kg`} style={{ fill: INK, fontSize: 12 }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* 3. 월별 비용 */}
      <Card title="월별 비용" sub={`${data.year}년 합계 ${won(t.cost)}`}
        table={{ head: ["월", "비용(원)"], rows: data.months.map((m) => [`${m.month}월`, m.cost]) }}>
        {t.cost === 0 ? <Empty text="비용을 적은 일지가 없어요" /> : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={months} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="label" {...axisProps} interval={0} tick={{ fill: INK2, fontSize: 10 }} />
              <YAxis {...axisProps} axisLine={false} tickFormatter={compact} />
              <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={({ active, payload, label }) => {
                const v = active ? Number(payload?.[0]?.value ?? 0) : null;
                return v === null ? null : <Tip title={String(label)} rows={[{ color: BLUE, name: "비용", value: won(v) }]} />;
              }} />
              <Bar dataKey="cost" fill={BLUE} barSize={20} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* 4. 물·비료 사용 추이 (단위가 달라 차트 두 개) */}
      <Card title="물·비료 사용 추이" sub={`${trendName} · 월별 합계`}
        table={{ head: ["월", "물(L)", "비료(kg)"], rows: trend.map((r) => [r.label, r.water, r.fert]) }}>
        <select value={cropOk ? crop : ""} onChange={(e) => setCrop(e.target.value)} className={`${inputCls} mb-3 text-sm`} aria-label="작물">
          <option value="">전체 작물</option>
          {data.crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <TrendChart rows={trend} k="water" unit="L" name="물" has={hasTrendW} />
        <TrendChart rows={trend} k="fert" unit="kg" name="비료" has={hasTrendF} />
      </Card>
    </>
  );
}

function TrendChart({ rows, k, unit, name, has }: {
  rows: { label: string; water: number; fert: number }[]; k: "water" | "fert"; unit: string; name: string; has: boolean;
}) {
  return (
    <div className="mt-1">
      <div className="text-xs font-semibold" style={{ color: INK2 }}>{name} ({unit})</div>
      {!has ? <Empty text={`${name} 사용량을 적은 일지가 없어요`} /> : (
        <ResponsiveContainer width="100%" height={150}>
          <LineChart data={rows} margin={{ top: 8, right: 18, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" {...axisProps} interval={0} tick={{ fill: INK2, fontSize: 10 }} />
            <YAxis {...axisProps} axisLine={false} tickFormatter={compact} />
            <Tooltip cursor={{ stroke: AXIS, strokeWidth: 1 }} content={({ active, payload, label }) => {
              const v = active ? Number(payload?.[0]?.value ?? 0) : null;
              return v === null ? null : <Tip title={String(label)} rows={[{ color: BLUE, name, value: `${fmt(v)}${unit}` }]} />;
            }} />
            <Line dataKey={k} stroke={BLUE} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
              dot={{ r: 4, fill: BLUE, stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 5, fill: BLUE, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
