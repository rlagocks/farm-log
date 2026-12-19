"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { NUMBER_FIELDS, WEATHERS, WORK_TYPES, type JournalInput, type NumKey } from "@/lib/types";
import { kb, resizeImage, toBase64 } from "@/lib/resize";

type Opt = { id: string; name: string };
type Photo = { key: string; file: File; url: string; before: number; ai: string };
type Usage = { input: number; output: number; krw: number };
type Month = { month: string; krw: number; count: number };
const USAGE_KEY = "farmlog-ai-usage";
const thisMonth = () => today().slice(0, 7);
const won = (n: number) => (n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString());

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
  const [blog, setBlog] = useState("");
  const [usage, setUsage] = useState<Usage | null>(null);
  const [month, setMonth] = useState<Month | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<React.ReactNode>("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDate(today()); // eslint-disable-line react-hooks/set-state-in-effect
    try {
      const m = JSON.parse(localStorage.getItem(USAGE_KEY) ?? "null") as Month | null;
      if (m && m.month === thisMonth()) setMonth(m);
    } catch {}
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
        const ai = await toBase64(await resizeImage(f, 1024, 0.7)); // AI에는 더 작게 보내서 비용 절약
        added.push({ key: crypto.randomUUID(), file: small, url: URL.createObjectURL(small), before: f.size, ai });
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
    setKeywords(""); setNums({}); setTitle(""); setBody(""); setBlog(""); setUsage(null); setDate(today());
  }

  const nameOf = (list: Opt[], ids: string[]) => ids.map((id) => list.find((o) => o.id === id)?.name ?? "").filter(Boolean);

  async function makeDraft() {
    if (!keywords.trim() && !photos.length) { setStatus("키워드나 사진을 먼저 넣어주세요"); return; }
    setAiBusy(true); setStatus("✨ AI가 일지를 쓰는 중… (10~20초)");
    try {
      const numsNow: Record<string, number> = {};
      for (const f of NUMBER_FIELDS) {
        const v = parseFloat(nums[f.key] ?? "");
        if (Number.isFinite(v)) numsNow[`${f.label}(${f.unit})`] = v;
      }
      const r = await fetch("/api/ai", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          date, zones: nameOf(opts.zones, zoneIds), crops: nameOf(opts.crops, cropIds), works,
          weather: weather[0] ?? "", keywords, nums: numsNow, images: photos.slice(0, 8).map((p) => p.ai),
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setTitle(j.draft.title); setBody(j.draft.body); setBlog(j.draft.blog);
      // 키워드에서 뽑은 숫자는 비어 있는 칸만 채움
      setNums((n) => {
        const out = { ...n };
        for (const f of NUMBER_FIELDS) {
          const v = j.draft.extracted[f.key];
          if (typeof v === "number" && !(n[f.key] ?? "").trim()) out[f.key] = String(v);
        }
        return out;
      });
      setUsage(j.usage);
      const prev = month && month.month === thisMonth() ? month : { month: thisMonth(), krw: 0, count: 0 };
      const next = { month: prev.month, krw: prev.krw + j.usage.krw, count: prev.count + 1 };
      setMonth(next); localStorage.setItem(USAGE_KEY, JSON.stringify(next));
      setStatus("✨ 다 썼어요. 읽어보고 고칠 곳은 고친 뒤 저장하세요.");
    } catch (e) {
      setStatus(<span className="text-red-700">❌ {e instanceof Error ? e.message : String(e)}</span>);
    } finally {
      setAiBusy(false);
    }
  }

  async function copyBlog() {
    const text = blog.trim() || [title || `${date} 농사일지`, "", body].join("\n");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t);
      t.select(); document.execCommand("copy"); t.remove();
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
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

      <button type="button" onClick={makeDraft} disabled={aiBusy || busy}
        className="w-full rounded-xl border-2 border-green-700 py-3 text-lg text-green-800 disabled:opacity-50">
        {aiBusy ? "✨ 쓰는 중…" : body ? "✨ AI로 다시 쓰기" : "✨ AI로 글 만들기"}
      </button>
      {(usage || month) && (
        <p className="text-center text-xs text-gray-500">
          {usage && <>이번 글 약 {won(usage.krw)}원 (입력 {usage.input.toLocaleString()} · 출력 {usage.output.toLocaleString()} 토큰)</>}
          {usage && month && " · "}
          {month && <>이번 달 {month.count}회 약 {won(month.krw)}원</>}
        </p>
      )}

      <section className="space-y-2">
        <Label>제목 · 본문 (노션에 저장되는 글, 직접 고쳐도 돼요)</Label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`${date} 농사일지`} className={input} />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} placeholder="오늘 한 일" className={input} />
      </section>

      <section className="space-y-2">
        <Label>네이버 블로그용 글</Label>
        <textarea value={blog} onChange={(e) => setBlog(e.target.value)} rows={6}
          placeholder="AI로 글을 만들면 블로그 말투 버전이 여기 생겨요" className={input} />
        <button type="button" onClick={copyBlog} disabled={!blog.trim() && !body.trim()}
          className="w-full rounded-xl bg-[#03c75a] py-3 text-white disabled:opacity-40">
          {copied ? "✅ 복사했어요! 블로그 글쓰기에 붙여넣기" : "📋 네이버 블로그용 복사"}
        </button>
        <p className="text-xs text-gray-500">사진은 블로그 글쓰기 화면에서 직접 올려주세요. (블로그 자동 업로드는 네이버 약관상 지원하지 않아요)</p>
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
