import { listRoutes } from "@/lib/crud";
import { zoneCfg } from "@/lib/cfg";

export const { GET, POST } = listRoutes(zoneCfg);
