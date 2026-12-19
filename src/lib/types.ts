export const WORK_TYPES = ["파종", "정식", "물주기", "시비", "방제", "제초", "수확", "기타"] as const;
export const WEATHERS = ["맑음", "구름", "흐림", "비", "눈", "바람"] as const;

export const NUMBER_FIELDS = [
  { key: "hours", label: "작업시간", unit: "시간", prop: "작업시간(시간)" },
  { key: "water", label: "물 사용량", unit: "L", prop: "물 사용량(L)" },
  { key: "fert", label: "비료량", unit: "kg", prop: "비료량(kg)" },
  { key: "harvest", label: "수확량", unit: "kg", prop: "수확량(kg)" },
  { key: "cost", label: "비용", unit: "원", prop: "비용(원)" },
] as const;
export type NumKey = (typeof NUMBER_FIELDS)[number]["key"];

export type JournalInput = {
  title: string;
  date: string; // YYYY-MM-DD
  zoneIds: string[];
  cropIds: string[];
  works: string[];
  weather: string;
  keywords: string;
  body: string;
  nums: Partial<Record<NumKey, number>>;
  photos: { id: string; name: string }[]; // 노션 file_upload id
};
