import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { notion } from "@/lib/notion";

const MAX = 5 * 1024 * 1024; // 노션 무료 플랜 파일당 5MB

// 사진 1장 → 노션 파일 업로드. (Vercel 요청 크기 4.5MB 제한 때문에 한 장씩 보냄)
export async function POST(req: Request) {
  const denied = await guard();
  if (denied) return denied;
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "사진이 없어요" }, { status: 400 });
    if (file.size > MAX) return NextResponse.json({ error: "사진이 5MB를 넘어요" }, { status: 400 });
    if (!file.type.startsWith("image/")) return NextResponse.json({ error: "이미지만 올릴 수 있어요" }, { status: 400 });
    const up = await notion().fileUploads.create({ mode: "single_part", filename: file.name, content_type: file.type });
    await notion().fileUploads.send({ file_upload_id: up.id, file: { filename: file.name, data: file } });
    return NextResponse.json({ id: up.id, name: file.name });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
