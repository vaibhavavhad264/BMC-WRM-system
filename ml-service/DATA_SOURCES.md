# Machine Learning Datasets & Sources

## 1. Real Public Weather Data (`datasets/historical_weather.csv`)
- **Provider:** Open-Meteo Historical Weather API (`https://archive-api.open-meteo.com/v1/archive`)
- **Location:** Greater Mumbai (`latitude: 19.0760`, `longitude: 72.8777`, `timezone: Asia/Kolkata`)
- **Period:** `2021-01-01` to `2025-12-31` (5 complete years, ~1,826 daily observations aggregated into 60 monthly records)
- **Measured Variables:** Daily mean/max/min temperature (°C) and daily precipitation sum (mm)

## 2. Public Mumbai Water Reference Context
- **BMC 7-Lake Combined Useful Storage Capacity:** ~1,447,363 ML across Vihar, Tulsi, Tansa, Modak Sagar, Upper Vaitarna, Middle Vaitarna, and Bhatsa.
- **BMC City Daily Supply / Estimated Demand Scale:** ~3,950–4,100 MLD supplied against ~4,400 MLD city demand benchmark.
- **MongoDB Application Records:** Live predictions combine stored MongoDB reservoir levels, ward supply/consumption records, unresolved leakage complaints, and Open-Meteo recent rainfall/temperature.

## 3. Synthetic Training Labels & Variables (`shortage_training_data.csv` & `demand_training_data.csv`)
- **Demand Training Dataset (`60` monthly rows, 2021–2025):** Combines **real** Open-Meteo monthly average temperature and rainfall with **reproducible synthetic** Mumbai daily water demand (MLD) reflecting seasonal summer demand peaks, monsoon reductions, and modest urban growth.
- **Shortage Training Dataset (`180` rows: 60 monthly weather-linked + 120 threshold scenarios):** Combines **real** Open-Meteo monthly weather with synthetic reservoir storage curves and unresolved complaint scenarios labelled using the project's transparent reference thresholds (`<30%` Critical/High, `30–50%` Warning/Moderate, `>50%` Normal/Low).
- **Important Limitation:** Because synthetic labels were generated from documented threshold assumptions rather than audited BMC drought/water-cut logs, model accuracy metrics reflect performance on simulated data and **not** independent real-world municipal forecasting validation.
