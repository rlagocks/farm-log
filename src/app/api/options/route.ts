import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { listTitles } from "@/lib/notion";
import { env } from "@/lib/env";

// 작성 화면의 구역/작물 선택지
export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  try {
    const [zones, crops] = await Promise.all([listTitles(env.zonesDs), listTitles(env.cropsDs)]);
    return NextResponse.json({ zones, crops });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
