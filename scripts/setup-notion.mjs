// 노션에 구역/작물/일지 DB 3개를 만들고, .env.local 에 넣을 ID를 출력합니다.
// 실행: npm run setup:notion   (.env.local 에 NOTION_TOKEN, NOTION_PARENT_PAGE_ID 필요)
import { Client } from "@notionhq/client";

const token = process.env.NOTION_TOKEN;
const parent = process.env.NOTION_PARENT_PAGE_ID;
if (!token || !parent) {
  console.error("❌ .env.local 에 NOTION_TOKEN 과 NOTION_PARENT_PAGE_ID 를 먼저 넣어주세요.");
  process.exit(1);
}
const notion = new Client({ auth: token });
const t = (s) => [{ type: "text", text: { content: s } }];

async function makeDb(title, icon, properties) {
  const db = await notion.databases.create({
    parent: { type: "page_id", page_id: parent },
    title: t(title),
    icon: { type: "emoji", emoji: icon },
    initial_data_source: { properties },
  });
  return db.data_sources[0].id;
}

// 양방향 관계를 먼저 시도하고, 안 되면 단방향으로
async function relation(dsId, propName, targetDs, syncedName) {
  const props = (type) => ({
    [propName]: {
      relation: type === "dual"
        ? { data_source_id: targetDs, type: "dual_property", dual_property: { synced_property_name: syncedName } }
        : { data_source_id: targetDs, type: "single_property", single_property: {} },
    },
  });
  try {
    await notion.dataSources.update({ data_source_id: dsId, properties: props("dual") });
  } catch (e) {
    console.warn(`  (양방향 관계 실패 → 단방향으로: ${e.message})`);
    await notion.dataSources.update({ data_source_id: dsId, properties: props("single") });
  }
}

const sel = (names) => ({ options: names.map((name) => ({ name })) });

console.log("1/3 구역 DB 만드는 중…");
const zones = await makeDb("구역", "🗺️", {
  "구역명": { title: {} },
  "면적(㎡)": { number: { format: "number" } },
  "위치/메모": { rich_text: {} },
});

console.log("2/3 작물 DB 만드는 중…");
const crops = await makeDb("작물", "🌱", {
  "작물명": { title: {} },
  "품종": { rich_text: {} },
  "정식일": { date: {} },
  "수확 예정일": { date: {} },
  "상태": { select: sel(["육묘", "생육", "수확", "종료"]) },
});
await relation(crops, "구역", zones, "현재 작물");

console.log("3/3 일지 DB 만드는 중…");
const journal = await makeDb("농사일지", "📒", {
  "제목": { title: {} },
  "날짜": { date: {} },
  "작업 종류": { multi_select: sel(["파종", "정식", "물주기", "시비", "방제", "제초", "수확", "기타"]) },
  "날씨": { select: sel(["맑음", "구름", "흐림", "비", "눈", "바람"]) },
  "키워드 원문": { rich_text: {} },
  "작업시간(시간)": { number: { format: "number" } },
  "물 사용량(L)": { number: { format: "number" } },
  "비료량(kg)": { number: { format: "number" } },
  "수확량(kg)": { number: { format: "number" } },
  "비용(원)": { number: { format: "won" } },
  "사진": { files: {} },
});
await relation(journal, "구역", zones, "일지");
await relation(journal, "작물", crops, "일지");

console.log("\n✅ 완료! 아래 3줄을 .env.local 에 붙여넣으세요:\n");
console.log(`NOTION_ZONES_DS=${zones}`);
console.log(`NOTION_CROPS_DS=${crops}`);
console.log(`NOTION_JOURNAL_DS=${journal}`);
