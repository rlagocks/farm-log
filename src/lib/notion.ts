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

/** 노션 페이지 속성을 단순한 값으로 */
export type Flat = Record<string, string | number | string[] | null>;
type AnyProp = { type: string; [k: string]: unknown };
export function flatten(page: unknown): { id: string; url: string; props: Flat; photos: string[] } {
  const p = page as { id: string; url?: string; properties: Record<string, AnyProp> };
  const props: Flat = {};
  let photos: string[] = [];
  for (const [name, v] of Object.entries(p.properties)) {
    const x = v as Record<string, unknown>;
    switch (v.type) {
      case "title": case "rich_text":
        props[name] = (x[v.type] as { plain_text: string }[]).map((t) => t.plain_text).join(""); break;
      case "number": props[name] = x.number as number | null; break;
      case "date": props[name] = (x.date as { start: string } | null)?.start ?? null; break;
      case "select": props[name] = (x.select as { name: string } | null)?.name ?? null; break;
      case "multi_select": props[name] = (x.multi_select as { name: string }[]).map((s) => s.name); break;
      case "relation": props[name] = (x.relation as { id: string }[]).map((r) => r.id); break;
      case "files":
        photos = (x.files as { type: string; file?: { url: string }; external?: { url: string } }[])
          .map((f) => f.file?.url ?? f.external?.url ?? "").filter(Boolean);
        props[name] = photos.length; break;
    }
  }
  return { id: p.id, url: p.url ?? "", props, photos };
}

export async function queryAll(dataSourceId: string, sorts?: Parameters<Client["dataSources"]["query"]>[0]["sorts"]) {
  const pages: unknown[] = [];
  let cursor: string | undefined;
  do {
    const r = await notion().dataSources.query({ data_source_id: dataSourceId, start_cursor: cursor, page_size: 100, sorts });
    pages.push(...r.results.filter((x) => "properties" in x));
    cursor = r.has_more ? (r.next_cursor ?? undefined) : undefined;
  } while (cursor);
  return pages.map(flatten);
}

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
