import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { guard } from "@/lib/auth";
import { writeDraft, type AiInput } from "@/lib/ai";

export const maxDuration = 60;

export async function POST(req: Request) {
  const denied = await guard();
  if (denied) return denied;
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "서버에 ANTHROPIC_API_KEY가 없어요 (.env.local 확인)" }, { status: 500 });
  }
  try {
    const input = (await req.json()) as AiInput;
    input.images = (input.images ?? []).slice(0, 8);
    if (!input.keywords?.trim() && !input.images.length) {
      return NextResponse.json({ error: "키워드나 사진을 넣어주세요" }, { status: 400 });
    }
    return NextResponse.json(await writeDraft(input));
  } catch (e) {
    let msg = e instanceof Error ? e.message : String(e);
    if (e instanceof Anthropic.AuthenticationError) msg = "Claude API 키가 잘못됐어요";
    else if (e instanceof Anthropic.PermissionDeniedError) msg = "Claude API 권한이 없어요 (크레딧 충전 확인)";
    else if (e instanceof Anthropic.RateLimitError) msg = "요청이 너무 많아요. 잠시 후 다시 해주세요";
    else if (e instanceof Anthropic.BadRequestError) msg = `요청 오류 (크레딧 부족일 수 있어요): ${msg}`;
    else if (e instanceof Anthropic.APIConnectionError) msg = "Claude 서버에 연결하지 못했어요";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
