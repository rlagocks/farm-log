import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE, isValid } from "./session";

/** API 라우트 맨 앞에서 호출. 로그인 안 됐으면 401 응답을 돌려줌 */
export async function guard(): Promise<NextResponse | null> {
  const c = (await cookies()).get(COOKIE)?.value;
  if (await isValid(c)) return null;
  return NextResponse.json({ error: "로그인이 필요해요" }, { status: 401 });
}
