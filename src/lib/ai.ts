import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

export const MODEL = "claude-haiku-5-5";
// Haiku 5.5 가격 (프롬프트 10만 토큰 이하): 입력 $0.10, 출력 $0.50 / 100만 토큰
const PRICE_IN = 0.1 / 1e6;
const PRICE_OUT = 0.5 / 1e6;

const num = z.number().nullable();
export const Draft = z.object({
  title: z.string().describe("일지 제목, 20자 안팎"),
  body: z.string().describe("농사일지 본문, 300~600자, 1인칭 기록체"),
  blog: z.string().describe("네이버 블로그용 글: 본문과 같은 내용을 친근한 블로그 말투로, 맨 끝에 해시태그 5~8개"),
  extracted: z.object({
    hours: num.describe("작업시간(시간)"),
    water: num.describe("물 사용량(L)"),
    fert: num.describe("비료량(kg)"),
    harvest: num.describe("수확량(kg)"),
    cost: num.describe("비용(원)"),
  }).describe("키워드에 숫자가 명시된 것만. 없으면 null"),
});
export type DraftT = z.infer<typeof Draft>;

const SYSTEM = `너는 한 농부의 개인 농사일지를 대신 정리해 주는 도우미야.
입력: 날짜, 구역, 작물, 작업 종류, 날씨, 농부가 적은 짧은 키워드, 숫자 기록, 밭 사진.

규칙
- 본문(body)은 농부 본인이 쓴 것처럼 1인칭 기록체("~했다", "~였다")로 300~600자.
- 입력과 사진에서 확인되는 사실만 쓴다. 하지 않은 작업, 없는 수치, 병명 진단, 날씨를 지어내지 않는다.
- 사진은 실제로 보이는 것(생육 상태, 잎 색, 해충 흔적, 작업 모습 등)만 조심스럽게 묘사한다. 확실하지 않으면 "~처럼 보였다"로 쓴다.
- 키워드가 짧으면 글도 짧아도 된다. 분량을 채우려고 내용을 만들지 않는다.
- 다음에 할 일이 키워드에 있으면 마지막에 한 줄로 적는다.
- extracted: 키워드에 숫자가 직접 나온 항목만 숫자로 바꾼다 (예: "물 20리터" → water 20, "두 시간 반" → hours 2.5, "3만원" → cost 30000). 추측 금지, 없으면 null.
- blog: body와 같은 사실을 친근한 존댓말 블로그 말투로. 이모지는 조금만. 지어낸 내용 금지. 끝에 #해시태그 5~8개.`;

export type AiInput = {
  date: string; zones: string[]; crops: string[]; works: string[]; weather: string;
  keywords: string; nums: Record<string, number>; images: string[]; // base64 JPEG
};

export async function writeDraft(input: AiInput) {
  const client = new Anthropic(); // ANTHROPIC_API_KEY 환경변수 사용 (서버에서만)
  const info = [
    `날짜: ${input.date}`,
    `구역: ${input.zones.join(", ") || "-"}`,
    `작물: ${input.crops.join(", ") || "-"}`,
    `작업 종류: ${input.works.join(", ") || "-"}`,
    `날씨: ${input.weather || "-"}`,
    `숫자 기록: ${Object.entries(input.nums).map(([k, v]) => `${k} ${v}`).join(", ") || "-"}`,
    `키워드: ${input.keywords || "-"}`,
    `사진: ${input.images.length}장`,
  ].join("\n");

  const content: Anthropic.ContentBlockParam[] = [
    ...input.images.map((data): Anthropic.ImageBlockParam => ({
      type: "image", source: { type: "base64", media_type: "image/jpeg", data },
    })),
    { type: "text", text: info },
  ];

  const res = await client.messages.parse({
    model: MODEL,
    max_tokens: 8000,
    system: SYSTEM,
    thinking: { type: "adaptive" },
    output_config: { effort: "low", format: zodOutputFormat(Draft) },
    messages: [{ role: "user", content }],
  });

  if (res.stop_reason === "refusal") throw new Error("AI가 이 요청은 작성할 수 없다고 했어요. 키워드를 바꿔서 다시 해보세요.");
  if (res.stop_reason === "max_tokens") throw new Error("AI 답이 너무 길어 잘렸어요. 다시 시도해 주세요.");
  if (!res.parsed_output) throw new Error("AI 답을 읽지 못했어요. 다시 시도해 주세요.");

  const usd = res.usage.input_tokens * PRICE_IN + res.usage.output_tokens * PRICE_OUT;
  const rate = Number(process.env.USD_KRW) || 1450;
  return {
    draft: res.parsed_output,
    usage: { input: res.usage.input_tokens, output: res.usage.output_tokens, usd, krw: usd * rate },
  };
}
