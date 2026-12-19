import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE, isValid } from "./lib/session";

export async function proxy(req: NextRequest) {
  if (await isValid(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "로그인이 필요해요" }, { status: 401 });
  }
  const url = new URL("/login", req.url);
  return NextResponse.redirect(url);
}

export const config = {
  // 로그인 화면/로그인 API/정적 파일은 제외
  matcher: ["/((?!login|api/login|_next/static|_next/image|favicon.ico|manifest.webmanifest|icons/|sw.js|offline.html).*)"],
};
