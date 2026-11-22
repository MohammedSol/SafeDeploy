import type { ZodType } from "zod";
import {
  fastApiErrorSchema,
  healthResponseSchema,
  modelsCompareResponseSchema,
  predictionHistoryResponseSchema,
  predictionResponseSchema,
  salesResponseSchema,
  salesSummaryResponseSchema,
  type FastApiErrorDetail,
  type HealthResponse,
  type PredictionRequest,
} from "./api-types";

type ApiErrorKind = "configuration" | "http" | "network" | "timeout" | "invalid_response";

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
    readonly info: {
      status?: number;
      detail?: FastApiErrorDetail;
      health?: HealthResponse;
      cause?: unknown;
    } = {},
  ) {
    super(message, { cause: info.cause });
    this.name = "ApiError";
  }
}

export function createApiClient(baseUrl: string | undefined, timeoutMs = 10_000) {
  function endpoint(path: string) {
    try {
      const url = new URL(baseUrl ?? "");
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error("Protocole HTTP(S) requis");
      }
      return new URL(path, url);
    } catch (cause) {
      throw new ApiError("configuration", "L’URL de l’API est absente ou invalide.", { cause });
    }
  }

  async function request<T>(
    path: string,
    read: (response: Response) => Promise<T>,
    init?: RequestInit,
  ): Promise<T> {
    const url = endpoint(path);
    const signal = AbortSignal.timeout(timeoutMs);

    try {
      const response = await fetch(url, { ...init, cache: "no-store", signal });

      if (!response.ok) {
        const body: unknown = await response.json().catch((error: unknown) => {
          if (error instanceof SyntaxError) return undefined;
          throw error;
        });
        const error = fastApiErrorSchema.safeParse(body);
        const detail = error.success ? error.data.detail : undefined;
        const health = path === "/health" ? healthResponseSchema.safeParse(body) : undefined;

        throw new ApiError(
          "http",
          typeof detail === "string" ? detail : `L’API a répondu avec le statut ${response.status}.`,
          { status: response.status, detail, health: health?.data },
        );
      }

      return await read(response);
    } catch (cause) {
      if (cause instanceof ApiError) throw cause;
      if (signal.aborted) {
        throw new ApiError("timeout", "Le délai de réponse de l’API est dépassé.", { cause });
      }
      throw new ApiError("network", "Impossible de joindre l’API.", { cause });
    }
  }

  function json<T>(path: string, schema: ZodType<T>, init?: RequestInit): Promise<T> {
    return request(path, async (response) => {
      let body: unknown;
      try {
        body = await response.json();
      } catch (cause) {
        if (!(cause instanceof SyntaxError)) throw cause;
        throw new ApiError("invalid_response", "La réponse de l’API n’est pas un JSON valide.", {
          status: response.status,
          cause,
        });
      }

      const result = schema.safeParse(body);
      if (!result.success) {
        throw new ApiError("invalid_response", "La réponse de l’API ne respecte pas le contrat.", {
          status: response.status,
          cause: result.error,
        });
      }
      return result.data;
    }, init);
  }

  return {
    getSales: () => json("/api/sales", salesResponseSchema),
    getSalesSummary: () => json("/api/sales/summary", salesSummaryResponseSchema),
    getPredictionHistory: () => json("/api/predictions/history", predictionHistoryResponseSchema),
    compareModels: () => json("/api/models/compare", modelsCompareResponseSchema),
    getHealth: () => json("/health", healthResponseSchema),
    getMetrics: () => request("/metrics", (response) => response.text()),
    createPrediction: (body?: PredictionRequest | null) =>
      json("/api/predictions", predictionResponseSchema, {
        method: "POST",
        ...(body !== undefined && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      }),
  };
}

export const browserApi = createApiClient(process.env.NEXT_PUBLIC_API_URL);
