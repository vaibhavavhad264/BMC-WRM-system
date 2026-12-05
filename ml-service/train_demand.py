"""
Train Water Demand Forecasting Model (LinearRegression)
-------------------------------------------------------
Uses Scikit-learn's LinearRegression on 60 monthly records (2021-2025) with a strict
chronological split: first 48 months (2021-2024) for training, last 12 months (2025) for testing.
Also compares performance against a simple previous-month persistence baseline.
"""

from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "datasets" / "demand_training_data.csv"
MODELS_DIR = BASE_DIR / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)

FEATURES = ["month", "prev_month_demand_mld", "avg_temp_c", "monthly_rainfall_mm"]


def train():
    df = pd.read_csv(DATA_PATH).sort_values(["year", "month"]).reset_index(drop=True)

    # Chronological 48-month train / 12-month test split (no future data leakage)
    split_idx = len(df) - 12
    train_df = df.iloc[:split_idx]
    test_df = df.iloc[split_idx:]

    X_train, y_train = train_df[FEATURES], train_df["water_demand_mld"]
    X_test, y_test = test_df[FEATURES], test_df["water_demand_mld"]

    model = LinearRegression()
    model.fit(X_train, y_train)

    y_pred = np.maximum(0.0, model.predict(X_test))

    mae = float(mean_absolute_error(y_test, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_test, y_pred)))
    r2 = float(r2_score(y_test, y_pred))

    # Previous-month baseline comparison
    baseline_pred = test_df["prev_month_demand_mld"].values
    base_mae = float(mean_absolute_error(y_test, baseline_pred))
    base_rmse = float(np.sqrt(mean_squared_error(y_test, baseline_pred)))
    base_r2 = float(r2_score(y_test, baseline_pred))

    # Compute historical monthly climate averages for next-month inputs when forecast unavailable
    monthly_climate = (
        df.groupby("month", as_index=False)
        .agg(
            avg_temp_c=("avg_temp_c", "mean"),
            monthly_rainfall_mm=("monthly_rainfall_mm", "mean"),
        )
        .round(2)
        .to_dict(orient="records")
    )
    climate_by_month = {int(r["month"]): r for r in monthly_climate}

    coefficients = {
        feat: round(float(coef), 4)
        for feat, coef in zip(FEATURES, model.coef_)
    }

    print("=== LinearRegression Demand Forecast Evaluation (Chronological 48/12 Split) ===")
    print(f"LinearRegression -> MAE: {mae:.2f} MLD | RMSE: {rmse:.2f} MLD | R2: {r2:.4f}")
    print(f"Prev-Month Base  -> MAE: {base_mae:.2f} MLD | RMSE: {base_rmse:.2f} MLD | R2: {base_r2:.4f}")
    print("Coefficients:", coefficients, "Intercept:", round(float(model.intercept_), 2))

    # Keep recent 18 months of training series for chart display
    recent_series = df.tail(18)[["period", "water_demand_mld", "avg_temp_c", "monthly_rainfall_mm"]].to_dict(
        orient="records"
    )

    artifact = {
        "model": model,
        "features": FEATURES,
        "algorithm": "LinearRegression",
        "unit": "MLD (Million Litres per Day)",
        "training_months": int(len(train_df)),
        "test_months": int(len(test_df)),
        "metrics": {
            "mae_mld": round(mae, 2),
            "rmse_mld": round(rmse, 2),
            "r2_score": round(r2, 4),
            "baseline_mae_mld": round(base_mae, 2),
            "baseline_rmse_mld": round(base_rmse, 2),
            "baseline_r2_score": round(base_r2, 4),
        },
        "coefficients": coefficients,
        "intercept": round(float(model.intercept_), 2),
        "climate_by_month": climate_by_month,
        "recent_historical_series": recent_series,
        "disclaimer": (
            "Estimated monthly Mumbai demand in MLD trained on real 5-year Open-Meteo climate data "
            "combined with synthetic consumption/demand figures grounded in BMC city supply scale."
        ),
    }

    out_file = MODELS_DIR / "demand_model.joblib"
    joblib.dump(artifact, out_file)
    print(f"Saved Linear Regression model artifact -> {out_file}")


if __name__ == "__main__":
    train()
