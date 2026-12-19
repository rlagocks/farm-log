// 비밀번호 → 쿠키 토큰 (Web Crypto: proxy와 라우트 모두에서 동작)
export const COOKIE = "farm_session";

export async function tokenFor(password: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("farm-log-session-v1"));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function isValid(cookie: string | undefined): Promise<boolean> {
  const pw = process.env.APP_PASSWORD;
  if (!pw || !cookie) return false;
  const want = await tokenFor(pw);
  if (want.length !== cookie.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ cookie.charCodeAt(i);
  return diff === 0;
}
