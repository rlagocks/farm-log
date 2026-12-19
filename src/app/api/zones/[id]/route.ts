import { itemRoutes } from "@/lib/crud";
import { zoneCfg } from "@/lib/cfg";

export const { PATCH, DELETE } = itemRoutes(zoneCfg);
