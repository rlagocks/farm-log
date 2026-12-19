import "server-only";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`환경변수 ${name} 이(가) 비어 있어요. .env.local 을 확인하세요.`);
  return v;
}

export const env = {
  get appPassword() { return need("APP_PASSWORD"); },
  get notionToken() { return need("NOTION_TOKEN"); },
  get zonesDs() { return need("NOTION_ZONES_DS"); },
  get cropsDs() { return need("NOTION_CROPS_DS"); },
  get journalDs() { return need("NOTION_JOURNAL_DS"); },
};
