"use client";
export type Opt = { id: string; name: string };

export function Chips({ items, value, onChange, multi = true }: {
  items: readonly Opt[] | readonly string[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean;
}) {
  const list = items.map((i) => (typeof i === "string" ? { id: i, name: i } : i));
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((o) => {
        const on = value.includes(o.id);
        return (
          <button type="button" key={o.id}
            onClick={() => onChange(on ? value.filter((x) => x !== o.id) : multi ? [...value, o.id] : [o.id])}
            className={`rounded-full border px-3 py-1.5 ${on ? "bg-green-700 text-white border-green-700" : "bg-white"}`}>
            {o.name}
          </button>
        );
      })}
    </div>
  );
}

export const Label = ({ children }: { children: React.ReactNode }) => (
  <div className="text-sm font-semibold text-gray-700 mb-1.5">{children}</div>
);

export const inputCls = "w-full rounded-xl border px-3 py-2.5 bg-white";

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const r = await fetch(url, {
    ...init,
    headers: init?.json !== undefined ? { "content-type": "application/json" } : init?.headers,
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? `오류 (${r.status})`);
  return j as T;
}
