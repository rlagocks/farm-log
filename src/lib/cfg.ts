import "server-only";
import { env } from "./env";
import { cropProps, toCrop, toZone, zoneProps } from "./farm-server";
import type { Crop, Zone } from "./farm";

const needName = (name: unknown, isNew: boolean, what: string) =>
  (isNew || name !== undefined) && !(typeof name === "string" && name.trim()) ? `${what} 이름을 넣어주세요` : null;

export const zoneCfg = {
  ds: () => env.zonesDs, titleProp: "구역명", toItem: toZone, toProps: zoneProps,
  validate: (z: Partial<Zone>, isNew: boolean) => needName(z.name, isNew, "구역"),
};
export const cropCfg = {
  ds: () => env.cropsDs, titleProp: "작물명", toItem: toCrop, toProps: cropProps,
  validate: (c: Partial<Crop>, isNew: boolean) => needName(c.name, isNew, "작물"),
};
