import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { notion, rt } from "@/lib/notion";
import { env } from "@/lib/env";

// 노션 연결 테스트: 일지 DB에 테스트 페이지 1개를 만듭니다.
export async function POST() {
  const denied = await guard();
  if (denied) return denied;
  try {
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
    const page = await notion().pages.create({
      parent: { type: "data_source_id", data_source_id: env.journalDs },
      properties: {
        "제목": { title: rt("연결 테스트 ✅ (지워도 돼요)") },
        "날짜": { date: { start: today } },
        "작업 종류": { multi_select: [{ name: "기타" }] },
      },
      children: [{ paragraph: { rich_text: rt("농사일지 앱에서 보낸 연결 테스트 페이지입니다.") } }],
    });
    return NextResponse.json({ ok: true, url: "url" in page ? page.url : null });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
