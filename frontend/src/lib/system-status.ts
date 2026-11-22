import "server-only";
import { cache } from "react";
import { ApiError } from "./api";
import { serverApi } from "./api-server";

export const readSystemHealth = cache(async () => {
  try {
    return { state: "responding" as const, health: await serverApi.getHealth() };
  } catch (error) {
    if (error instanceof ApiError && error.info.status === 503 && error.info.health) {
      return { state: "degraded" as const, health: error.info.health };
    }
    return { state: "unavailable" as const, health: undefined };
  }
});
