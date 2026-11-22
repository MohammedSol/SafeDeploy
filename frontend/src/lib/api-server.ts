import "server-only";
import { createApiClient } from "./api";

export const serverApi = createApiClient(process.env.INTERNAL_API_URL);
