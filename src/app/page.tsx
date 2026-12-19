"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { NUMBER_FIELDS, WEATHERS, WORK_TYPES, type JournalInput, type NumKey } from "@/lib/types";
import { kb, resizeImage } from "@/lib/resize";

type Opt = { id: string; name: string };
type Photo = { key: string; file: File; url: string; before: number };

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

function Chips({ items, value, onChange, multi = true }: {
  items: readonly Opt[] | readonly string[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean;
}) {
  const list = items.map((i) => (typeof i === "string" ? { id: i, name: i } : i));
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((o) => {
        const on = value.includes(o.id);
        return (
          <button type="button" key={o.id}
            onClick={() => onChange(on ? value.filter((x) => x !== o.id) : multi ? [...value, o.id] : [o.id])}
            className={`rounded-full border px-3 py-1.5 ${on ? "bg-green-700 text-white border-green-700" : "bg-white"}`}>
            {o.name}
          </button>
        );
      })}
    </div>
  );
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <div className="text-sm font-semibold text-gray-700 mb-1.5">{children}</div>
);

export default function Write() {
  const [opts, setOpts] = useState<{ zones: Opt[]; crops: Opt[] }>({ zones: [], crops: [] });
  const [optErr, setOptErr] = useState("");
  const [date, setDate] = useState("");
  const [zoneIds, setZoneIds] = useState<string[]>([]);
  const [cropIds, setCropIds] = useState<string[]>([]);
  const [works, setWorks] = useState<string[]>([]);
  const [weather, setWeather] = useState<string[]>([]);
  const [keywords, setKeywords] = useState("");
  const [nums, setNums] = useState<Partial<Record<NumKey, string>>>({});
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<React.ReactNode>("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDate(today()); // eslint-disable-line react-hooks/set-state-in-effect
    fetch("/api/options").then(async (r) => {
      const j = await r.json();
      if (r.ok) setOpts(j); else setOptErr(j.error);
    }).catch((e) => setOptErr(String(e)));
  }, []);

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setStatus("사진 줄이는 중…");
    const added: Photo[] = [];
    for (const f of Array.from(files)) {
      try {
        const small = await resizeImage(f);
        added.push({ key: crypto.randomUUID(), file: small, url: URL.createObjectURL(small), before: f.size });
      } catch {
        setStatus(`"${f.name}" 은(는) 읽을 수 없는 사진이에요`);
      }
    }
    setPhotos((p) => [...p, ...added]);
    setStatus("");
  }

  function removePhoto(key: string) {
    setPhotos((p) => {
      const x = p.find((q) => q.key === key);
      if (x) URL.revokeObjectURL(x.url);
      return p.filter((q) => q.key !== key);
    });
  }

  function reset() {
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    setPhotos([]); setZoneIds([]); setCropIds([]); setWorks([]); setWeather([]);
    setKeywords(""); setNums({}); setTitle(""); setBody(""); setDate(today());
  }

  async function save() {
    if (!keywords.trim() && !body.trim() && !photos.length) {
      setStatus("키워드, 본문, 사진 중 하나는 넣어주세요"); return;
    }
    setBusy(true);
    try {
      const uploaded: JournalInput["photos"] = [];
      for (let i = 0; i < photos.length; i++) {
        setStatus(`사진 올리는 중… (${i + 1}/${photos.length})`);
        const fd = new FormData();
        fd.append("file", photos[i].file);
        const r = await fetch("/api/upload", { method: "POST", body: fd });
        const j = await r.json();
        if (!r.ok) throw new Error(`사진 ${i + 1}: ${j.error}`);
        uploaded.push(j);
      }
      setStatus("노션에 저장 중…");
      const n: JournalInput["nums"] = {};
      for (const f of NUMBER_FIELDS) {
        const v = parseFloat(nums[f.key] ?? "");
        if (Number.isFinite(v)) n[f.key] = v;
      }
      const input: JournalInput = {
        title, date, zoneIds, cropIds, works, weather: weather[0] ?? "", keywords, body, nums: n, photos: uploaded,
      };
      const r = await fetch("/api/journal", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      reset();
      setStatus(<>✅ 저장했어요! <a className="underline" href={j.url} target="_blank">노션에서 보기</a></>);
    } catch (e) {
      setStatus(<span className="text-red-700">❌ {e instanceof Error ? e.message : String(e)}</span>);
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded-xl border px-3 py-2.5 bg-white";

  return (
    <main className="mx-auto max-w-md p-4 pb-28 space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">🌱 일지 쓰기</h1>
        <Link href="/settings" className="text-gray-500">설정</Link>
      </header>

      <section>
        <Label>날짜</Label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
      </section>

      {optErr && <p className="text-red-700 text-sm">구역/작물 목록을 못 불러왔어요: {optErr}</p>}
      <section>
        <Label>구역</Label>
        {opts.zones.length ? <Chips items={opts.zones} value={zoneIds} onChange={setZoneIds} />
          : <p className="text-sm text-gray-500">노션 &apos;구역&apos; DB에 구역을 추가하면 여기 나와요</p>}
      </section>
      <section>
        <Label>작물</Label>
        {opts.crops.length ? <Chips items={opts.crops} value={cropIds} onChange={setCropIds} />
          : <p className="text-sm text-gray-500">노션 &apos;작물&apos; DB에 작물을 추가하면 여기 나와요</p>}
      </section>

      <section>
        <Label>작업 종류</Label>
        <Chips items={WORK_TYPES} value={works} onChange={setWorks} />
      </section>
      <section>
        <Label>날씨</Label>
        <Chips items={WEATHERS} value={weather} onChange={setWeather} multi={false} />
      </section>

      <section>
        <Label>키워드 (짧게 적어도 돼요)</Label>
        <textarea value={keywords} onChange={(e) => setKeywords(e.target.value)} rows={3}
          placeholder="예) 고추 3번 이랑 물 20리터, 진딧물 조금 보임, 2시간" className={input} />
      </section>

      <section>
        <Label>사진</Label>
        <div className="grid grid-cols-3 gap-2">
          {photos.map((p) => (
            <div key={p.key} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="aspect-square w-full rounded-lg object-cover" />
              <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1 text-[10px] text-white">
                {kb(p.before)}→{kb(p.file.size)}
              </span>
              <button type="button" onClick={() => removePhoto(p.key)}
                className="absolute right-1 top-1 h-6 w-6 rounded-full bg-black/60 text-white">×</button>
            </div>
          ))}
          <label className="flex aspect-square cursor-pointer items-center justify-center rounded-lg border-2 border-dashed text-3xl text-gray-400">
            +
            <input type="file" accept="image/*" multiple className="hidden"
              onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
          </label>
        </div>
      </section>

      <section>
        <Label>숫자 기록 (선택)</Label>
        <div className="grid grid-cols-2 gap-2">
          {NUMBER_FIELDS.map((f) => (
            <label key={f.key} className="flex items-center gap-2 rounded-xl border bg-white px-3 py-2">
              <span className="text-sm text-gray-600 shrink-0">{f.label}</span>
              <input inputMode="decimal" value={nums[f.key] ?? ""}
                onChange={(e) => setNums((n) => ({ ...n, [f.key]: e.target.value }))}
                className="w-full min-w-0 text-right outline-none" />
              <span className="text-sm text-gray-500 whitespace-nowrap">{f.unit}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <Label>제목 · 본문 (3단계에서 AI가 채워줘요, 지금은 직접)</Label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`${date} 농사일지`} className={input} />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} placeholder="오늘 한 일" className={input} />
      </section>

      {status && <p className="rounded-xl bg-gray-100 p-3">{status}</p>}

      <div className="fixed inset-x-0 bottom-0 border-t bg-white/95 p-3">
        <div className="mx-auto max-w-md">
          <button onClick={save} disabled={busy}
            className="w-full rounded-xl bg-green-700 py-3.5 text-lg text-white disabled:opacity-50">
            {busy ? "저장 중…" : "노션에 저장"}
          </button>
        </div>
      </div>
    </main>
  );
}
