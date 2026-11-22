import type { ModelsCompareResponse, PredictionResponse, SalesResponse, SalesSummaryResponse } from "@/lib/api-types";

export const salesFixture: SalesResponse = {
  data: [{ month: "2025-01-01", revenue: 1000 }, { month: "2025-02-01", revenue: 1200 }],
};

export const summaryFixture: SalesSummaryResponse = {
  total_revenue: 2200, last_month_revenue: 1200, last_month: "2025-02-01", evolution_pct: 20,
};

export const predictionFixture: PredictionResponse = {
  id: 7, created_at: "2025-02-28T14:00:00Z", target_month: "2025-03-01",
  predicted_revenue: 1350, model_name: "sales-model", model_version: "3",
  input_features: { lag_1: 1200, rolling_mean_3: 1100, month: 3 },
};

export const modelsFixture: ModelsCompareResponse = {
  production_model: "production",
  production_version: "3",
  runs: [{
    run_id: "fixture-a", algorithm: "Random Forest", is_production: true,
    mae_cv: 100, rmse_cv: 120, r2_cv: 0.5, mae_test: 130, rmse_test: 145, r2_test: -0.12,
  }, {
    run_id: "fixture-b", algorithm: "XGBoost", is_production: false,
    mae_cv: 140, rmse_cv: 165, r2_cv: 0.2, mae_test: null, rmse_test: null, r2_test: null,
  }, {
    run_id: "fixture-c", algorithm: "Linear Regression", is_production: false,
    mae_cv: 180, rmse_cv: 210, r2_cv: -0.2, mae_test: 140, rmse_test: 150, r2_test: 0.1,
  }],
};
