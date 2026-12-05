"""
Dataset Preparation Script for Mumbai Water Resource Management System (ML Service)
---------------------------------------------------------------------------------
1. Fetches 5 complete years (2021-01-01 to 2025-12-31) of REAL daily historical Mumbai weather
   from the free Open-Meteo Historical Weather API.
2. Saves daily weather to datasets/historical_weather.csv.
3. Combines real monthly weather aggregates with documented BMC reference scales
   (1,447,363 ML 7-lake capacity; ~3,950-4,400 MLD city scale) to build:
   - datasets/shortage_training_data.csv (for DecisionTreeClassifier)
   - datasets/demand_training_data.csv   (for LinearRegression)

All synthetic water variables are explicitly tagged in a `data_provenance` column and
never presented as official live BMC sensor measurements.
"""

from pathlib import Path
import numpy as np
import pandas as pd
import requests

BASE_DIR = Path(__file__).resolve().parent
DATASETS_DIR = BASE_DIR / "datasets"
DATASETS_DIR.mkdir(parents=True, exist_ok=True)

MUMBAI_LAT = 19.0760
MUMBAI_LNG = 72.8777
START_DATE = "2021-01-01"
END_DATE = "2025-12-31"


def fetch_open_meteo_historical() -> pd.DataFrame:
    """Fetch 5 years of real daily Mumbai weather from Open-Meteo Archive API."""
    url = "https://archive-api.open-meteo.com/v1/archive"
    params = {
        "latitude": MUMBAI_LAT,
        "longitude": MUMBAI_LNG,
        "start_date": START_DATE,
        "end_date": END_DATE,
        "daily": "temperature_2m_mean,temperature_2m_max,temperature_2m_min,precipitation_sum",
        "timezone": "Asia/Kolkata",
    }
    print(f"Fetching Open-Meteo historical weather for Mumbai ({START_DATE} to {END_DATE})...")
    resp = requests.get(url, params=params, timeout=30)
    resp.raise_for_status()
    daily = resp.json()["daily"]

    df = pd.DataFrame(
        {
            "date": pd.to_datetime(daily["time"]),
            "temp_mean_c": daily["temperature_2m_mean"],
            "temp_max_c": daily["temperature_2m_max"],
            "temp_min_c": daily["temperature_2m_min"],
            "precipitation_mm": daily["precipitation_sum"],
        }
    )
    df = df.dropna().reset_index(drop=True)
    df["data_provenance"] = "real_open_meteo_archive"
    out_path = DATASETS_DIR / "historical_weather.csv"
    df.to_csv(out_path, index=False)
    print(f"Saved {len(df)} real daily weather rows -> {out_path}")
    return df


def aggregate_monthly_weather(daily_df: pd.DataFrame) -> pd.DataFrame:
    """Aggregate real daily Open-Meteo weather into 60 monthly records."""
    df = daily_df.copy()
    df["year"] = df["date"].dt.year
    df["month"] = df["date"].dt.month
    df["period"] = df["date"].dt.strftime("%Y-%m")

    monthly = (
        df.groupby(["period", "year", "month"], as_index=False)
        .agg(
            avg_temp_c=("temp_mean_c", "mean"),
            max_temp_c=("temp_max_c", "max"),
            min_temp_c=("temp_min_c", "min"),
            monthly_rainfall_mm=("precipitation_mm", "sum"),
        )
        .sort_values(["year", "month"])
        .reset_index(drop=True)
    )
    monthly["avg_temp_c"] = monthly["avg_temp_c"].round(2)
    monthly["monthly_rainfall_mm"] = monthly["monthly_rainfall_mm"].round(2)
    return monthly


def build_demand_dataset(monthly_weather: pd.DataFrame) -> pd.DataFrame:
    """
    Create 60-month Mumbai water demand dataset (2021-2025) combining:
    - Real monthly Open-Meteo temperature & rainfall
    - Reproducible synthetic daily city demand (MLD) grounded in BMC ~4,000-4,500 MLD scale
    """
    rng = np.random.default_rng(42)
    rows = []

    # Baseline Mumbai demand ~4,050 MLD in 2021 with gradual ~1.2% annual urban growth
    prev_demand = 4060.0
    for idx, row in monthly_weather.iterrows():
        month = int(row["month"])
        year_offset = int(row["year"]) - 2021
        avg_temp = float(row["avg_temp_c"])
        rain_mm = float(row["monthly_rainfall_mm"])

        # Seasonal demand driver: hot summer months (Mar-May) raise demand; monsoon reduces cooling/gardening draw slightly
        seasonal_summer = 120.0 if month in (3, 4, 5) else (-70.0 if month in (7, 8, 9) else 20.0)
        temp_effect = (avg_temp - 27.5) * 18.0
        rain_effect = -min(rain_mm, 800.0) * 0.08
        growth_trend = year_offset * 48.0
        noise = float(rng.normal(0.0, 22.0))

        # Linearly learnable realistic demand anchored to previous month inertia + weather/season
        demand_mld = (
            0.55 * prev_demand
            + 0.45 * (4050.0 + growth_trend + seasonal_summer)
            + temp_effect
            + rain_effect
            + noise
        )
        demand_mld = round(max(3200.0, demand_mld), 1)

        rows.append(
            {
                "period": row["period"],
                "year": int(row["year"]),
                "month": month,
                "prev_month_demand_mld": round(prev_demand, 1),
                "avg_temp_c": avg_temp,
                "monthly_rainfall_mm": rain_mm,
                "water_demand_mld": demand_mld,
                "weather_source": "real_open_meteo_archive",
                "demand_source": "synthetic_bmc_scale_model",
            }
        )
        prev_demand = demand_mld

    demand_df = pd.DataFrame(rows)
    out_path = DATASETS_DIR / "demand_training_data.csv"
    demand_df.to_csv(out_path, index=False)
    print(f"Saved {len(demand_df)} monthly demand records -> {out_path}")
    return demand_df


def assign_threshold_risk(storage_pct: float, rain_30d: float, temp_c: float, consumption_mld: float, leaks: int) -> str:
    """
    Transparent reference labeling rules aligned with Mumbai WRMS configured thresholds:
    - Critical storage (< 30%) OR combined severe stress -> High Risk
    - Warning storage (30-50%) OR elevated leaks/heat/low-rain -> Moderate Risk
    - Healthy storage (> 50%) and stable indicators -> Low Risk
    """
    if storage_pct < 30.0:
        return "High Risk"
    if storage_pct <= 42.0 and (rain_30d < 25.0 or leaks >= 18 or consumption_mld >= 4350.0):
        return "High Risk"
    if storage_pct <= 50.0 or leaks >= 14 or (rain_30d < 10.0 and temp_c >= 30.5 and storage_pct < 62.0):
        return "Moderate Risk"
    return "Low Risk"


def build_shortage_dataset(monthly_weather: pd.DataFrame, demand_df: pd.DataFrame) -> pd.DataFrame:
    """
    Build labelled training dataset for DecisionTreeClassifier using:
    - Real 60-month Open-Meteo weather + realistic Mumbai reservoir seasonal storage curve
      (storage peaks ~92-98% after monsoon in Sep-Oct and draws down to ~18-35% by May)
    - Additional reproducible synthetic threshold scenarios for balanced Low/Moderate/High coverage
    """
    rng = np.random.default_rng(108)
    rows = []

    # Approximate Mumbai 7-lake seasonal storage curve by calendar month (%)
    base_storage_by_month = {
        1: 68.0, 2: 57.0, 3: 46.0, 4: 35.0, 5: 25.0, 6: 38.0,
        7: 72.0, 8: 91.0, 9: 96.0, 10: 92.0, 11: 84.0, 12: 76.0,
    }

    for i, row in monthly_weather.iterrows():
        month = int(row["month"])
        rain_30d = float(row["monthly_rainfall_mm"])
        avg_temp = float(row["avg_temp_c"])
        consumption_mld = float(demand_df.loc[i, "water_demand_mld"])

        # Add realistic inter-annual variation around seasonal reservoir curve
        storage_pct = np.clip(
            base_storage_by_month[month] + (rain_30d - 180.0) * 0.015 + float(rng.normal(0.0, 5.5)),
            12.0,
            99.0,
        )
        storage_pct = round(float(storage_pct), 1)
        leaks = int(np.clip(round(6 + (100 - storage_pct) * 0.14 + rng.normal(0, 3)), 2, 28))
        label = assign_threshold_risk(storage_pct, rain_30d, avg_temp, consumption_mld, leaks)

        rows.append(
            {
                "reservoir_storage_pct": storage_pct,
                "rainfall_last_30d_mm": round(rain_30d, 1),
                "avg_temp_c": avg_temp,
                "water_consumption_mld": consumption_mld,
                "unresolved_leak_complaints": leaks,
                "month": month,
                "risk_label": label,
                "data_provenance": "real_weather_plus_synthetic_water",
            }
        )

    # Add 120 reproducible synthetic scenario samples across Low/Moderate/High combinations
    for _ in range(120):
        month = int(rng.integers(1, 13))
        storage_pct = round(float(rng.uniform(12.0, 95.0)), 1)
        rain_30d = round(float(rng.uniform(0.0, 650.0) if month in (6, 7, 8, 9) else rng.uniform(0.0, 45.0)), 1)
        avg_temp = round(float(rng.uniform(23.5, 34.0)), 1)
        consumption_mld = round(float(rng.uniform(3750.0, 4550.0)), 1)
        leaks = int(rng.integers(1, 26))
        label = assign_threshold_risk(storage_pct, rain_30d, avg_temp, consumption_mld, leaks)
        rows.append(
            {
                "reservoir_storage_pct": storage_pct,
                "rainfall_last_30d_mm": rain_30d,
                "avg_temp_c": avg_temp,
                "water_consumption_mld": consumption_mld,
                "unresolved_leak_complaints": leaks,
                "month": month,
                "risk_label": label,
                "data_provenance": "synthetic_threshold_scenario",
            }
        )

    shortage_df = pd.DataFrame(rows)
    out_path = DATASETS_DIR / "shortage_training_data.csv"
    shortage_df.to_csv(out_path, index=False)
    print(f"Saved {len(shortage_df)} shortage classification records -> {out_path}")
    print("Class distribution:\n", shortage_df["risk_label"].value_counts().to_string())
    return shortage_df


if __name__ == "__main__":
    daily_weather = fetch_open_meteo_historical()
    monthly_weather = aggregate_monthly_weather(daily_weather)
    demand_df = build_demand_dataset(monthly_weather)
    build_shortage_dataset(monthly_weather, demand_df)
    print("Dataset preparation complete.")
