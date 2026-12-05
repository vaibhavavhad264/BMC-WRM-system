# Machine Learning Implementation Guide — Mumbai Water Resource Management System

This guide explains how the two beginner-friendly Machine Learning features were added to the **Mumbai Water Resource Management System** while preserving the existing MERN architecture, UI design, authentication, and notification workflows.

---

## 1. Architecture Overview

The ML layer runs as a small, independent **FastAPI** microservice (`ml-service/`) called by the existing **Express** backend (`server/`). The React frontend never calls Python directly; authentication and graceful fallback remain in Express.

```text
React Frontend (Dashboard & Analytics)
        │  GET /api/ml/shortage-risk
        │  GET /api/ml/demand-forecast
        ▼
Express Backend (server/src/routes/ml.js + server/src/services/mlService.js)
        │  Assembles live MongoDB readings + Open-Meteo weather (2-min cache, 5s timeout)
        │  POST /predict/shortage | POST /predict/demand | GET /model-info
        ▼
Python FastAPI Service (ml-service/main.py on 127.0.0.1:8000)
        │  Loads Joblib models from ml-service/models/
        ▼
Scikit-learn Models -> JSON Prediction -> React Card / Recharts Line Chart
```

If FastAPI is stopped or `ML_ENABLED=false`, Express returns `{ available: false }` cleanly and the existing rule-based `RiskIndicatorCard` and Analytics charts continue operating without interruption.

---

## 2. Datasets & Data Provenance (`ml-service/DATA_SOURCES.md`)

1. **Real Historical Weather (`ml-service/datasets/historical_weather.csv`)**:
   - **1,826 daily rows** (`2021-01-01` to `2025-12-31`) fetched directly from the **Open-Meteo Historical Weather API** for Mumbai (`19.0760° N, 72.8777° E`).
   - Fields: daily rainfall (`rain_sum` in mm), mean temperature, max temperature, and min temperature.
2. **Synthetic / Simulated Training Tables**:
   - `ml-service/datasets/demand_training_data.csv` (60 monthly rows): real Open-Meteo monthly weather aggregated from the 1,826 daily rows, paired with **synthetic** city-scale water demand grounded around public BMC context (~3,950–4,100 MLD supply vs ~4,400 MLD demand; ~1,447,363 ML 7-lake capacity).
   - `ml-service/datasets/shortage_training_data.csv` (180 labelled scenarios): Open-Meteo seasonal weather statistics paired with simulated threshold-based shortage labels (`Low Risk`: 65, `Moderate Risk`: 74, `High Risk`: 41).
   - **Important:** Synthetic training data is kept completely outside MongoDB and is clearly tagged in code, docs, and UI disclaimers so it is never confused with official BMC records.

---

## 3. Feature 1 — Water-Shortage Risk Prediction (`DecisionTreeClassifier`)

- **Script:** `ml-service/train_shortage.py` -> saves `ml-service/models/shortage_model.joblib`
- **Model:** `DecisionTreeClassifier(max_depth=4, min_samples_leaf=3, random_state=42)`
- **Input Features (6):**
  1. `reservoir_storage_pct` — Combined active reservoir % from valid MongoDB `SourceReading` entries (requires >= 3 valid reservoirs, else returns `"Insufficient data for prediction"`)
  2. `rainfall_last_30d_mm` — Recent rainfall from Open-Meteo
  3. `avg_temp_c` — Average Mumbai temperature
  4. `water_consumption_mld` — City consumption proxy derived from MongoDB `WardWaterRecord`
  5. `unresolved_leak_complaints` — Open leakage/supply complaints in MongoDB `Complaint` collection
  6. `month` — Calendar month (`1` to `12`)
- **Evaluation Results (135 train / 45 test split):**
  - Accuracy: **0.8667** (86.7%)
  - Weighted Precision: **0.8667** | Weighted Recall: **0.8667** | Weighted F1-score: **0.8667**
  - Confusion Matrix (`[Low Risk, Moderate Risk, High Risk]`): `[[16, 0, 0], [0, 16, 3], [0, 3, 7]]`
- **Frontend Location:** Separate `MlShortagePredictionCard` on `/dashboard` right below the preserved rule-based `RiskIndicatorCard`. Includes expandable evaluation details for officers/admins and full English / Hindi / Marathi translations.

---

## 4. Feature 2 — Water Demand Forecasting (`LinearRegression`)

- **Script:** `ml-service/train_demand.py` -> saves `ml-service/models/demand_model.joblib`
- **Model:** `LinearRegression()` trained on chronological split (**48 months** `2021–2024` train / **12 months** `2025` test)
- **Input Features (4):** `month`, `prev_month_demand_mld`, `avg_temp_c`, `monthly_rainfall_mm`
- **Learned Equation:**
  - `Intercept`: `418.36`
  - `Coefficients`: `month = -0.8854`, `prev_month_demand_mld = 0.7672`, `avg_temp_c = 21.3008`, `monthly_rainfall_mm = -0.1548`
  - Intuition: higher temperature (`+21.3 MLD/°C`) increases demand; higher monsoon rainfall (`-0.155 MLD/mm`) reduces net demand; `prev_month_demand_mld` (`0.767`) captures demand persistence.
- **Evaluation Results vs Naive Previous-Month Baseline (on 2025 test year):**
  - Linear Regression: **MAE = 27.95 MLD | RMSE = 35.31 MLD | R² = 0.8740**
  - Naive Baseline: **MAE = 59.29 MLD | RMSE = 71.32 MLD | R² = 0.4856**
- **Frontend Location:** `MlDemandForecastCard` at the top of `/analytics` using Recharts (`LineChart` with solid dark navy line for historical series and dashed cyan line for next-month prediction).

---

## 5. How to Run the Full System

```powershell
# Terminal / Root command (starts FastAPI :8000, Express :5000, Vite :5173)
npm run dev
```

Or run individual services:
- `npm run ml` — FastAPI ML Service (`http://127.0.0.1:8000`)
- `npm run server` — Express Backend (`http://localhost:5000`)
- `npm run client` — Vite React Frontend (`http://localhost:5173`)

Run automated verification (uses mocked notifications; **0 real SMS or emails sent**):
```powershell
ml-service\.venv\Scripts\python.exe ml-service\test_ml.py
npm test
npm run build
```

---

## 6. College Viva Questions & Answers

1. **Why did you use a Decision Tree Classifier instead of Neural Networks for shortage risk?**
   - Decision Trees are interpretable (`max_depth=4`), work well on small tabular civic datasets, require no GPU/heavy tuning, and let municipal officers inspect the exact threshold rules (`reservoir_storage_pct`, `rainfall_last_30d_mm`, `unresolved_leak_complaints`) behind every risk label.
2. **Why keep the existing rule-based Risk Indicator alongside the ML Decision Tree card?**
   - Civic decision support needs deterministic threshold checks for transparency and compliance; ML serves as an advisory companion layer (`High/Moderate/Low Risk`) and can go offline cleanly without breaking operations.
3. **Why does Linear Regression outperform the naive previous-month baseline (`R² = 0.8740` vs `0.4856`)?**
   - Mumbai demand shifts sharply between hot pre-monsoon summer (`April–May`) and cool monsoon months (`July–August`). Including `avg_temp_c` (`+21.30 MLD/°C`) and `monthly_rainfall_mm` (`-0.155 MLD/mm`) captures seasonal swings that merely copying last month misses.
4. **Did you use synthetic data and how do you avoid misleading users?**
   - Weather features come from genuine 5-year Open-Meteo records (2021–2025), while reservoir/demand training labels use documented synthetic rules grounded in BMC MLD scale. Both the API responses and UI cards explicitly disclose this and avoid generating official water-cut warnings.
5. **What happens if the Python ML server stops running?**
   - Express catches the connection/timeout error inside `mlService.js` (`timeout = 5000 ms`) and returns `{ available: false }`. The MERN app stays 100% functional and displays a non-blocking offline notice in the ML cards.
