// 통계 응답 모양 (화면과 서버가 같이 씀)
export type MonthRow = {
  month: number; // 1~12
  works: Record<string, number>;
  hours: number; water: number; fert: number; harvest: number; cost: number;
};
export type Named = { id: string; name: string; value: number };
export type Stats = {
  year: number;
  totals: { count: number; hours: number; water: number; fert: number; harvest: number; cost: number };
  months: MonthRow[];
  harvestByZone: Named[];
  harvestByCrop: Named[];
  crops: { id: string; name: string }[];
  cropMonths: Record<string, { month: number; water: number; fert: number }[]>;
};
