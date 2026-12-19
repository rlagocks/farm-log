// 구역/작물: 화면과 서버가 같이 쓰는 모양
export const CROP_STATES = ["육묘", "생육", "수확", "종료"] as const;
export type Zone = { id: string; name: string; area: number | null; memo: string; cropIds: string[] };
export type Crop = {
  id: string; name: string; variety: string; planted: string | null; harvestDue: string | null;
  zoneIds: string[]; state: string | null;
};
export type JournalItem = {
  id: string; url: string; title: string; date: string | null; works: string[]; weather: string | null;
  zoneIds: string[]; cropIds: string[]; keywords: string; photo: string | null; photoCount: number;
  nums: Record<string, number | null>;
};
