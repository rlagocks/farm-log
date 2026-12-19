import { listRoutes } from "@/lib/crud";
import { cropCfg } from "@/lib/cfg";

export const { GET, POST } = listRoutes(cropCfg);
