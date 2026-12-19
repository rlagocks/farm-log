"use client";
import { useCallback, useEffect, useState } from "react";
import { Chips, Label, api, inputCls } from "@/components/ui";
import { CROP_STATES, type Crop, type Zone } from "@/lib/farm";

type ZoneDraft = { id?: string; name: string; area: string; memo: string };
type CropDraft = { id?: string; name: string; variety: string; planted: string; harvestDue: string; state: string[]; zoneIds: string[] };

const STATE_COLOR: Record<string, string> = {
  육묘: "bg-lime-100 text-lime-800", 생육: "bg-green-100 text-green-800",
  수확: "bg-amber-100 text-amber-800", 종료: "bg-gray-200 text-gray-600",
};

function Sheet({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="text-2xl text-gray-400">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function Zones() {
  const [zones, setZones] = useState<Zone[] | null>(null);
  const [crops, setCrops] = useState<Crop[] | null>(null);
  const [err, setErr] = useState("");
  const [zd, setZd] = useState<ZoneDraft | null>(null);
  const [cd, setCd] = useState<CropDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [showEnded, setShowEnded] = useState(false);

  const load = useCallback(async () => {
    try {
      const [z, c] = await Promise.all([api<Zone[]>("/api/zones"), api<Crop[]>("/api/crops")]);
      setZones(z); setCrops(c); setErr("");
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, []);
  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  const zoneName = (id: string) => zones?.find((z) => z.id === id)?.name ?? "";
  const cropName = (id: string) => crops?.find((c) => c.id === id)?.name ?? "";

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try { await fn(); setZd(null); setCd(null); await load(); }
    catch (e) { alert(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  function saveZone() {
    if (!zd) return;
    const area = parseFloat(zd.area);
    const body = { name: zd.name.trim(), area: Number.isFinite(area) ? area : null, memo: zd.memo };
    run(() => api(zd.id ? `/api/zones/${zd.id}` : "/api/zones", { method: zd.id ? "PATCH" : "POST", json: body }));
  }
  function saveCrop() {
    if (!cd) return;
    const body = {
      name: cd.name.trim(), variety: cd.variety, planted: cd.planted || null, harvestDue: cd.harvestDue || null,
      state: cd.state[0] ?? null, zoneIds: cd.zoneIds,
    };
    run(() => api(cd.id ? `/api/crops/${cd.id}` : "/api/crops", { method: cd.id ? "PATCH" : "POST", json: body }));
  }
  function del(kind: "zones" | "crops", id: string, name: string) {
    if (!confirm(`'${name}'을(를) 지울까요?\n노션 휴지통으로 가서 30일 안에는 되살릴 수 있어요.`)) return;
    run(() => api(`/api/${kind}/${id}`, { method: "DELETE" }));
  }

  const visibleCrops = (crops ?? []).filter((c) => showEnded || c.state !== "종료");
  const endedCount = (crops ?? []).filter((c) => c.state === "종료").length;

  return (
    <main className="mx-auto w-full max-w-md p-4 space-y-6">
      {err && <p className="rounded-xl bg-red-50 p-3 text-red-700">{err}</p>}

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">🗺️ 구역</h2>
          <button onClick={() => setZd({ name: "", area: "", memo: "" })} className="rounded-full bg-green-700 px-4 py-1.5 text-white">+ 구역</button>
        </div>
        {zones === null ? <p className="text-gray-500">불러오는 중…</p> : zones.length === 0 ? (
          <p className="text-gray-500">아직 구역이 없어요. 밭을 나눠서 이름을 붙여 보세요 (예: 앞밭, 비닐하우스 1동)</p>
        ) : zones.map((z) => (
          <button key={z.id} onClick={() => setZd({ id: z.id, name: z.name, area: z.area?.toString() ?? "", memo: z.memo })}
            className="block w-full rounded-xl border bg-white p-3 text-left">
            <div className="flex items-baseline justify-between">
              <span className="font-semibold">{z.name}</span>
              {z.area !== null && <span className="text-sm text-gray-500">{z.area.toLocaleString()}㎡ (약 {Math.round(z.area / 3.3058).toLocaleString()}평)</span>}
            </div>
            {z.cropIds.length > 0 && <div className="mt-1 text-sm text-green-800">🌱 {z.cropIds.map(cropName).filter(Boolean).join(", ")}</div>}
            {z.memo && <div className="mt-1 text-sm text-gray-500">{z.memo}</div>}
          </button>
        ))}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">🌱 작물</h2>
          <button onClick={() => setCd({ name: "", variety: "", planted: "", harvestDue: "", state: ["생육"], zoneIds: [] })}
            className="rounded-full bg-green-700 px-4 py-1.5 text-white">+ 작물</button>
        </div>
        {crops === null ? <p className="text-gray-500">불러오는 중…</p> : visibleCrops.length === 0 ? (
          <p className="text-gray-500">아직 작물이 없어요.</p>
        ) : visibleCrops.map((c) => (
          <button key={c.id} onClick={() => setCd({
            id: c.id, name: c.name, variety: c.variety, planted: c.planted ?? "", harvestDue: c.harvestDue ?? "",
            state: c.state ? [c.state] : [], zoneIds: c.zoneIds,
          })} className="block w-full rounded-xl border bg-white p-3 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{c.name}{c.variety && <span className="font-normal text-gray-500"> · {c.variety}</span>}</span>
              {c.state && <span className={`rounded-full px-2 py-0.5 text-xs ${STATE_COLOR[c.state] ?? "bg-gray-100"}`}>{c.state}</span>}
            </div>
            <div className="mt-1 text-sm text-gray-500">
              {c.zoneIds.length > 0 && <>📍 {c.zoneIds.map(zoneName).filter(Boolean).join(", ")} </>}
              {c.planted && <>· 정식 {c.planted} </>}
              {c.harvestDue && <>· 수확 예정 {c.harvestDue}</>}
            </div>
          </button>
        ))}
        {endedCount > 0 && (
          <button onClick={() => setShowEnded((v) => !v)} className="w-full py-2 text-sm text-gray-500">
            {showEnded ? "끝난 작물 숨기기" : `끝난 작물 ${endedCount}개 보기`}
          </button>
        )}
      </section>

      {zd && (
        <Sheet title={zd.id ? "구역 고치기" : "새 구역"} onClose={() => setZd(null)}>
          <div><Label>이름</Label><input autoFocus value={zd.name} onChange={(e) => setZd({ ...zd, name: e.target.value })} placeholder="예) 앞밭" className={inputCls} /></div>
          <div><Label>면적 (㎡, 선택)</Label><input inputMode="decimal" value={zd.area} onChange={(e) => setZd({ ...zd, area: e.target.value })} placeholder="예) 330  (100평 ≈ 330㎡)" className={inputCls} /></div>
          <div><Label>위치/메모 (선택)</Label><textarea rows={2} value={zd.memo} onChange={(e) => setZd({ ...zd, memo: e.target.value })} className={inputCls} /></div>
          <button onClick={saveZone} disabled={busy} className="w-full rounded-xl bg-green-700 py-3 text-white disabled:opacity-50">{busy ? "저장 중…" : "저장"}</button>
          {zd.id && <button onClick={() => del("zones", zd.id!, zd.name)} disabled={busy} className="w-full py-2 text-red-600">구역 지우기</button>}
        </Sheet>
      )}

      {cd && (
        <Sheet title={cd.id ? "작물 고치기" : "새 작물"} onClose={() => setCd(null)}>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>작물명</Label><input autoFocus value={cd.name} onChange={(e) => setCd({ ...cd, name: e.target.value })} placeholder="예) 고추" className={inputCls} /></div>
            <div><Label>품종 (선택)</Label><input value={cd.variety} onChange={(e) => setCd({ ...cd, variety: e.target.value })} placeholder="예) 청양" className={inputCls} /></div>
            <div><Label>정식일</Label><input type="date" value={cd.planted} onChange={(e) => setCd({ ...cd, planted: e.target.value })} className={inputCls} /></div>
            <div><Label>수확 예정일</Label><input type="date" value={cd.harvestDue} onChange={(e) => setCd({ ...cd, harvestDue: e.target.value })} className={inputCls} /></div>
          </div>
          <div><Label>상태</Label><Chips items={CROP_STATES} value={cd.state} onChange={(v) => setCd({ ...cd, state: v })} multi={false} /></div>
          <div><Label>구역</Label>
            {zones?.length ? <Chips items={zones.map((z) => ({ id: z.id, name: z.name }))} value={cd.zoneIds} onChange={(v) => setCd({ ...cd, zoneIds: v })} />
              : <p className="text-sm text-gray-500">구역을 먼저 만들어 주세요</p>}
          </div>
          <button onClick={saveCrop} disabled={busy} className="w-full rounded-xl bg-green-700 py-3 text-white disabled:opacity-50">{busy ? "저장 중…" : "저장"}</button>
          {cd.id && <button onClick={() => del("crops", cd.id!, cd.name)} disabled={busy} className="w-full py-2 text-red-600">작물 지우기</button>}
        </Sheet>
      )}
    </main>
  );
}
