import { NextResponse } from "next/server";
import type { BlockObjectRequest, CreatePageParameters } from "@notionhq/client";
import { guard } from "@/lib/auth";
import { errMsg, flatten, notion, rt } from "@/lib/notion";
import { toJournal } from "@/lib/farm-server";
import { env } from "@/lib/env";
import { NUMBER_FIELDS, type JournalInput } from "@/lib/types";

type Props = NonNullable<CreatePageParameters["properties"]>;

function paragraphs(text: string): BlockObjectRequest[] {
  const out: BlockObjectRequest[] = [];
  for (const para of text.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)) {
    for (let i = 0; i < para.length; i += 1900) {
      out.push({ paragraph: { rich_text: rt(para.slice(i, i + 1900)) } });
    }
  }
  return out;
}

// 일지 1건을 노션에 저장
export async function POST(req: Request) {
  const denied = await guard();
  if (denied) return denied;
  try {
    const j = (await req.json()) as JournalInput;
    if (!j.date) return NextResponse.json({ error: "날짜를 넣어주세요" }, { status: 400 });

    const props: Props = {
      "제목": { title: rt(j.title?.trim() || `${j.date} 농사일지`) },
      "날짜": { date: { start: j.date } },
      "작업 종류": { multi_select: (j.works ?? []).map((name) => ({ name })) },
      "키워드 원문": { rich_text: rt(j.keywords ?? "") },
      "구역": { relation: (j.zoneIds ?? []).map((id) => ({ id })) },
      "작물": { relation: (j.cropIds ?? []).map((id) => ({ id })) },
      "사진": {
        files: (j.photos ?? []).map((p) => ({ type: "file_upload" as const, file_upload: { id: p.id }, name: p.name.slice(0, 100) })),
      },
    };
    if (j.weather) props["날씨"] = { select: { name: j.weather } };
    for (const f of NUMBER_FIELDS) {
      const v = j.nums?.[f.key];
      if (typeof v === "number" && Number.isFinite(v)) props[f.prop] = { number: v };
    }

    const children: BlockObjectRequest[] = [
      ...paragraphs(j.body ?? ""),
      ...(j.photos ?? []).map((p): BlockObjectRequest => ({ image: { type: "file_upload", file_upload: { id: p.id } } })),
    ];

    const page = await notion().pages.create({
      parent: { type: "data_source_id", data_source_id: env.journalDs },
      properties: props,
      children: children.slice(0, 100),
    });
    return NextResponse.json({ ok: true, url: "url" in page ? page.url : null });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

type Filter = NonNullable<Parameters<ReturnType<typeof notion>["dataSources"]["query"]>[0]["filter"]>;

// 일지 목록: ?from=YYYY-MM-DD&to=&zone=id&crop=id&work=물주기&cursor=
export async function GET(req: Request) {
  const denied = await guard();
  if (denied) return denied;
  try {
    const q = new URL(req.url).searchParams;
    const and: Filter[] = [];
    if (q.get("from")) and.push({ property: "날짜", date: { on_or_after: q.get("from")! } });
    if (q.get("to")) and.push({ property: "날짜", date: { on_or_before: q.get("to")! } });
    if (q.get("zone")) and.push({ property: "구역", relation: { contains: q.get("zone")! } });
    if (q.get("crop")) and.push({ property: "작물", relation: { contains: q.get("crop")! } });
    if (q.get("work")) and.push({ property: "작업 종류", multi_select: { contains: q.get("work")! } });
    const r = await notion().dataSources.query({
      data_source_id: env.journalDs,
      filter: and.length ? ({ and } as Filter) : undefined,
      sorts: [{ property: "날짜", direction: "descending" }, { timestamp: "created_time", direction: "descending" }],
      page_size: 20,
      start_cursor: q.get("cursor") || undefined,
    });
    const items = r.results.filter((x) => "properties" in x).map((x) => toJournal(flatten(x)));
    return NextResponse.json({ items, next: r.has_more ? r.next_cursor : null });
  } catch (e) {
    return NextResponse.json({ error: errMsg(e) }, { status: 500 });
  }
}
