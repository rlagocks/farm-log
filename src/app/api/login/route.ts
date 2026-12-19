import { NextResponse } from "next/server";
import { COOKIE, tokenFor } from "@/lib/session";

export async function POST(req: Request) {
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  const pw = process.env.APP_PASSWORD;
  if (!pw) return NextResponse.json({ error: "서버에 APP_PASSWORD가 설정되지 않았어요" }, { status: 500 });
  if (password !== pw) {
    // 인터넷에 열린 주소라 비밀번호를 마구 넣어보는 것을 느리게
    await new Promise((r) => setTimeout(r, 1500));
    return NextResponse.json({ error: "비밀번호가 달라요" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await tokenFor(pw), {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 180,
  });
  return res;
}
