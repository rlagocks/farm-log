import "server-only";
import type { CreatePageParameters } from "@notionhq/client";
import { flatten, rt } from "./notion";
import type { Crop, JournalItem, Zone } from "./farm";
import { NUMBER_FIELDS } from "./types";

type Props = NonNullable<CreatePageParameters["properties"]>;
type F = ReturnType<typeof flatten>;
const s = (v: unknown) => (typeof v === "string" ? v : "");
const n = (v: unknown) => (typeof v === "number" ? v : null);
const a = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
const d = (v: unknown) => (typeof v === "string" && v ? v : null);

export const toZone = ({ id, props: p }: F): Zone => ({
  id, name: s(p["구역명"]), area: n(p["면적(㎡)"]), memo: s(p["위치/메모"]), cropIds: a(p["현재 작물"]),
});
export const toCrop = ({ id, props: p }: F): Crop => ({
  id, name: s(p["작물명"]), variety: s(p["품종"]), planted: d(p["정식일"]), harvestDue: d(p["수확 예정일"]),
  zoneIds: a(p["구역"]), state: d(p["상태"]),
});
export const toJournal = ({ id, url, props: p, photos }: F): JournalItem => ({
  id, url, title: s(p["제목"]), date: d(p["날짜"]), works: a(p["작업 종류"]), weather: d(p["날씨"]),
  zoneIds: a(p["구역"]), cropIds: a(p["작물"]), keywords: s(p["키워드 원문"]),
  photo: photos[0] ?? null, photoCount: photos.length,
  nums: Object.fromEntries(NUMBER_FIELDS.map((f) => [f.key, n(p[f.prop])])),
});

export function zoneProps(z: Partial<Zone>): Props {
  const out: Props = {};
  if (z.name !== undefined) out["구역명"] = { title: rt(z.name) };
  if (z.area !== undefined) out["면적(㎡)"] = { number: z.area };
  if (z.memo !== undefined) out["위치/메모"] = { rich_text: rt(z.memo) };
  return out;
}
export function cropProps(c: Partial<Crop>): Props {
  const out: Props = {};
  if (c.name !== undefined) out["작물명"] = { title: rt(c.name) };
  if (c.variety !== undefined) out["품종"] = { rich_text: rt(c.variety) };
  if (c.planted !== undefined) out["정식일"] = { date: c.planted ? { start: c.planted } : null };
  if (c.harvestDue !== undefined) out["수확 예정일"] = { date: c.harvestDue ? { start: c.harvestDue } : null };
  if (c.state !== undefined) out["상태"] = { select: c.state ? { name: c.state } : null };
  if (c.zoneIds !== undefined) out["구역"] = { relation: c.zoneIds.map((id) => ({ id })) };
  return out;
}
