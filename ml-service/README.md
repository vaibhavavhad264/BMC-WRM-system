# Mumbai WRMS — Python Machine Learning Microservice (`ml-service`)

This independent FastAPI microservice provides two beginner-friendly Scikit-learn models for the **Mumbai Water Resource Management System**:

1. **Water-Shortage Risk Prediction (`DecisionTreeClassifier`, `max_depth=4`)**
   Classifies upcoming water-shortage risk into `Low Risk`, `Moderate Risk`, or `High Risk`.
2. **Water Demand Forecasting (`LinearRegression`)**
   Predicts next-month city water demand in **MLD (Million Litres per Day)** alongside the historical baseline series.

## Setup & Training

```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt

# 1. Fetch real Open-Meteo Mumbai weather (2021–2025) & build training CSVs
.\.venv\Scripts\python.exe prepare_data.py

# 2. Train & evaluate models (writes models/*.joblib)
.\.venv\Scripts\python.exe train_shortage.py
.\.venv\Scripts\python.exe train_demand.py

# 3. Run unit tests
.\.venv\Scripts\python.exe test_ml.py

# 4. Start FastAPI server on port 8000
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

## API Endpoints

- `GET /health` — Model readiness status
- `POST /predict/shortage` — Returns predicted shortage risk category, contributing factors, and model metadata
- `POST /predict/demand` — Returns next-month demand prediction (MLD), climate inputs, and historical chart points
- `GET /model-info` — Returns trained model parameters, Decision Tree rules, Regression coefficients, and test metrics

## Data Provenance

See [DATA_SOURCES.md](./DATA_SOURCES.md) for the exact distinction between real historical Open-Meteo weather data (`datasets/historical_weather.csv`) and clearly tagged synthetic training series (`datasets/demand_training_data.csv`, `datasets/shortage_training_data.csv`).
