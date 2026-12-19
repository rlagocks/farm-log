import "server-only";
import { NextResponse } from "next/server";
import type { CreatePageParameters } from "@notionhq/client";
import { guard } from "./auth";
import { errMsg, flatten, notion, queryAll } from "./notion";

type Props = NonNullable<CreatePageParameters["properties"]>;
type Cfg<T> = {
  ds: () => string; titleProp: string; toItem: (f: ReturnType<typeof flatten>) => T;
  toProps: (x: Partial<T>) => Props; validate: (x: Partial<T>, isNew: boolean) => string | null;
};
type Ctx = { params: Promise<{ id: string }> };

export function listRoutes<T>(c: Cfg<T>) {
  return {
    async GET() {
      const denied = await guard(); if (denied) return denied;
      try {
        const items = await queryAll(c.ds(), [{ property: c.titleProp, direction: "ascending" }]);
        return NextResponse.json(items.map(c.toItem));
      } catch (e) { return NextResponse.json({ error: errMsg(e) }, { status: 500 }); }
    },
    async POST(req: Request) {
      const denied = await guard(); if (denied) return denied;
      try {
        const body = (await req.json()) as Partial<T>;
        const bad = c.validate(body, true);
        if (bad) return NextResponse.json({ error: bad }, { status: 400 });
        const page = await notion().pages.create({ parent: { type: "data_source_id", data_source_id: c.ds() }, properties: c.toProps(body) });
        return NextResponse.json(c.toItem(flatten(page)));
      } catch (e) { return NextResponse.json({ error: errMsg(e) }, { status: 500 }); }
    },
  };
}

export function itemRoutes<T>(c: Cfg<T>) {
  return {
    async PATCH(req: Request, ctx: Ctx) {
      const denied = await guard(); if (denied) return denied;
      try {
        const { id } = await ctx.params;
        const body = (await req.json()) as Partial<T>;
        const bad = c.validate(body, false);
        if (bad) return NextResponse.json({ error: bad }, { status: 400 });
        const page = await notion().pages.update({ page_id: id, properties: c.toProps(body) });
        return NextResponse.json(c.toItem(flatten(page)));
      } catch (e) { return NextResponse.json({ error: errMsg(e) }, { status: 500 }); }
    },
    // 삭제 = 노션 휴지통으로 (30일 안에 되살릴 수 있음)
    async DELETE(_req: Request, ctx: Ctx) {
      const denied = await guard(); if (denied) return denied;
      try {
        const { id } = await ctx.params;
        await notion().pages.update({ page_id: id, in_trash: true });
        return NextResponse.json({ ok: true });
      } catch (e) { return NextResponse.json({ error: errMsg(e) }, { status: 500 }); }
    },
  };
}
