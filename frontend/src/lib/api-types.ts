import { z } from "zod";

const date = z.iso.date();
const timestamp = z.union([
  z.iso.datetime({ offset: true }),
  z.iso.datetime({ local: true }),
]);
const revenue = z.number().nonnegative();

export const saleRecordSchema = z.object({ month: date, revenue });
export const salesResponseSchema = z.object({ data: z.array(saleRecordSchema) });

export const salesSummaryResponseSchema = z.object({
  total_revenue: revenue,
  last_month_revenue: revenue,
  last_month: date,
  evolution_pct: z.number().nullable(),
});

export const predictionRequestSchema = z.object({
  lag_1: revenue.nullish(),
  rolling_mean_3: revenue.nullish(),
  month: z.int().min(1).max(12).nullish(),
});

export const predictionResponseSchema = z.object({
  id: z.int(),
  created_at: timestamp,
  target_month: date,
  predicted_revenue: revenue,
  model_name: z.string(),
  model_version: z.string().nullable(),
  input_features: z.record(z.string(), z.unknown()),
});

export const predictionHistoryResponseSchema = z.object({
  data: z.array(predictionResponseSchema),
});

export const modelRunMetricsSchema = z.object({
  run_id: z.string(),
  algorithm: z.string(),
  mae_cv: z.number(),
  rmse_cv: z.number(),
  r2_cv: z.number(),
  mae_test: z.number().nullable(),
  rmse_test: z.number().nullable(),
  r2_test: z.number().nullable(),
  is_production: z.boolean(),
});

export const modelsCompareResponseSchema = z.object({
  production_model: z.string(),
  production_version: z.string().nullable(),
  runs: z.array(modelRunMetricsSchema),
});

export const healthResponseSchema = z.object({
  status: z.string(),
  database: z.string(),
  model: z.string(),
});

export const fastApiErrorSchema = z.object({
  detail: z.union([
    z.string(),
    z.array(z.object({
      loc: z.array(z.union([z.string(), z.number()])),
      msg: z.string(),
      type: z.string(),
      input: z.unknown().optional(),
      ctx: z.record(z.string(), z.unknown()).optional(),
    })),
  ]),
});

export type SaleRecord = z.infer<typeof saleRecordSchema>;
export type SalesResponse = z.infer<typeof salesResponseSchema>;
export type SalesSummaryResponse = z.infer<typeof salesSummaryResponseSchema>;
export type PredictionRequest = z.infer<typeof predictionRequestSchema>;
export type PredictionResponse = z.infer<typeof predictionResponseSchema>;
export type PredictionHistoryResponse = z.infer<typeof predictionHistoryResponseSchema>;
export type ModelRunMetrics = z.infer<typeof modelRunMetricsSchema>;
export type ModelsCompareResponse = z.infer<typeof modelsCompareResponseSchema>;
export type HealthResponse = z.infer<typeof healthResponseSchema>;
export type FastApiErrorDetail = z.infer<typeof fastApiErrorSchema>["detail"];
