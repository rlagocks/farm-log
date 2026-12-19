import "server-only";
import { Client } from "@notionhq/client";
import { env } from "./env";

let client: Client | null = null;
export function notion(): Client {
  if (!client) client = new Client({ auth: env.notionToken, baseUrl: process.env.NOTION_BASE_URL || undefined });
  return client;
}

export const rt = (s: string) => [{ type: "text" as const, text: { content: s.slice(0, 2000) } }];

/** 데이터소스의 모든 페이지를 [id, 제목] 목록으로 */
export async function listTitles(dataSourceId: string): Promise<{ id: string; name: string }[]> {
  const out: { id: string; name: string }[] = [];
  let cursor: string | undefined;
  do {
    const r = await notion().dataSources.query({ data_source_id: dataSourceId, start_cursor: cursor, page_size: 100 });
    for (const p of r.results) {
      if (!("properties" in p)) continue;
      const title = Object.values(p.properties).find((v) => v.type === "title");
      const name = title && title.type === "title" ? title.title.map((t: { plain_text: string }) => t.plain_text).join("") : "";
      out.push({ id: p.id, name: name || "(이름 없음)" });
    }
    cursor = r.has_more ? (r.next_cursor ?? undefined) : undefined;
  } while (cursor);
  return out;
}
