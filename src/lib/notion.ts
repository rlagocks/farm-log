import "server-only";
import { Client } from "@notionhq/client";
import { env } from "./env";

let client: Client | null = null;
export function notion(): Client {
  if (!client) client = new Client({ auth: env.notionToken });
  return client;
}

export const rt = (s: string) => [{ type: "text" as const, text: { content: s.slice(0, 2000) } }];
