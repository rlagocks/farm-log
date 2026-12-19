import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { env } from "@/lib/env";
import { errMsg, flatten, notion, queryAll } from "@/lib/notion";
import { toCrop, toJournal, toZone } from "@/lib/farm-server";
import { WORK_TYPES } from "@/lib/types";
import type { MonthRow, Named, Stats } from "@/lib/stats";

const r1 = (x: number) => Math.round(x * 10) / 10;

// 한 해 통계: ?year=2026
export async function GET(req: Request) {
  const denied = await guard();
  if (denied) return denied;
  try {
    const year = Number(new URL(req.url).searchParams.get("year")) || new Date().getFullYear();
    const [zones, crops] = await Promise.all([
      queryAll(env.zonesDs).then((x) => x.map(toZone)),
      queryAll(env.cropsDs).then((x) => x.map(toCrop)),
    ]);

    // 그 해 일지 전부 (100개씩)
    const items = [];
    let cursor: string | undefined;
    do {
      const r = await notion().dataSources.query({
        data_source_id: env.journalDs,
        filter: { and: [
          { property: "날짜", date: { on_or_after: `${year}-01-01` } },
          { property: "날짜", date: { on_or_before: `${year}-12-31` } },
        ] },
        start_cursor: cursor, page_size: 100,
      });
      items.push(...r.results.filter((x) => "properties" in x).map((x) => toJournal(flatten(x))));
      cursor = r.has_more ? (r.next_cursor ?? undefined) : undefined;
    } while (cursor);

    const months: MonthRow[] = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1, works: Object.fromEntries(WORK_TYPES.map((w) => [w, 0])),
      hours: 0, water: 0, fert: 0, harvest: 0, cost: 0,
    }));
    const totals = { count: items.length, hours: 0, water: 0, fert: 0, harvest: 0, cost: 0 };
    const zoneH = new Map<string, number>();
    const cropH = new Map<string, number>();
    const cropM = new Map<string, { month: number; water: number; fert: number }[]>();
    const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

    for (const j of items) {
      if (!j.date) continue;
      const m = months[Number(j.date.slice(5, 7)) - 1];
      if (!m) continue;
      for (const w of j.works) m.works[w] = (m.works[w] ?? 0) + 1;
      const v = { hours: num(j.nums.hours), water: num(j.nums.water), fert: num(j.nums.fert), harvest: num(j.nums.harvest), cost: num(j.nums.cost) };
      for (const k of Object.keys(v) as (keyof typeof v)[]) { m[k] += v[k]; totals[k] += v[k]; }
      // 여러 구역·작물을 고른 일지는 똑같이 나눠서 더함
      for (const id of j.zoneIds) zoneH.set(id, (zoneH.get(id) ?? 0) + v.harvest / j.zoneIds.length);
      for (const id of j.cropIds) {
        cropH.set(id, (cropH.get(id) ?? 0) + v.harvest / j.cropIds.length);
        if (!cropM.has(id)) cropM.set(id, Array.from({ length: 12 }, (_, i) => ({ month: i + 1, water: 0, fert: 0 })));
        const cm = cropM.get(id)![m.month - 1];
        cm.water += v.water / j.cropIds.length;
        cm.fert += v.fert / j.cropIds.length;
      }
    }

    const cropName = (id: string) => {
      const c = crops.find((x) => x.id === id);
      return c ? (c.variety ? `${c.name}(${c.variety})` : c.name) : "(지운 작물)";
    };
    const zoneName = (id: string) => zones.find((x) => x.id === id)?.name ?? "(지운 구역)";
    const ranked = (mp: Map<string, number>, name: (id: string) => string): Named[] =>
      [...mp].filter(([, v]) => v > 0).map(([id, v]) => ({ id, name: name(id), value: r1(v) })).sort((a, b) => b.value - a.value);

    for (const m of months) for (const k of ["hours", "water", "fert", "harvest", "cost"] as const) m[k] = r1(m[k]);
    for (const k of ["hours", "water", "fert", "harvest", "cost"] as const) totals[k] = r1(totals[k]);
    const cropMonths = Object.fromEntries([...cropM].map(([id, rows]) =>
      [id, rows.map((r) => ({ month: r.month, water: r1(r.water), fert: r1(r.fert) }))]));

    const body: Stats = {
      year, totals, months,
      harvestByZone: ranked(zoneH, zoneName),
      harvestByCrop: ranked(cropH, cropName),
      crops: [...cropM.keys()].map((id) => ({ id, name: cropName(id) })),
      cropMonths,
    };
    return NextResponse.json(body);
  } catch (e) {
    return NextResponse.json({ error: errMsg(e) }, { status: 500 });
  }
}
