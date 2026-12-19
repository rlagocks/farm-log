import { itemRoutes } from "@/lib/crud";
import { cropCfg } from "@/lib/cfg";

export const { PATCH, DELETE } = itemRoutes(cropCfg);
