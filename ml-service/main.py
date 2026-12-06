"""
FastAPI ML Microservice for Mumbai Water Resource Management System
-------------------------------------------------------------------
Endpoints:
- GET  /health
- POST /predict/shortage
- POST /predict/demand
- GET  /model-info
"""

from datetime import datetime, timezone
import os
from pathlib import Path
import secrets
from typing import List, Optional
import joblib
import pandas as pd
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
SHORTAGE_MODEL_PATH = BASE_DIR / "models" / "shortage_model.joblib"
DEMAND_MODEL_PATH = BASE_DIR / "models" / "demand_model.joblib"

app = FastAPI(
    title="Mumbai WRMS Machine Learning Service",
    description="Decision Tree shortage-risk classification and Linear Regression water demand forecasting.",
    version="1.0.0",
)

shortage_artifact = joblib.load(SHORTAGE_MODEL_PATH) if SHORTAGE_MODEL_PATH.exists() else None
demand_artifact = joblib.load(DEMAND_MODEL_PATH) if DEMAND_MODEL_PATH.exists() else None


def verify_api_key(x_api_key: Optional[str] = Header(default=None, alias="X-API-Key")):
    """Enforce shared-secret authentication when ML_SERVICE_API_KEY is configured."""
    expected = (os.getenv("ML_SERVICE_API_KEY") or "").strip()
    if not expected:
        return
    if not x_api_key or not secrets.compare_digest(x_api_key.strip(), expected):
        raise HTTPException(status_code=401, detail="Unauthorized ML service request.")


class ShortageRequest(BaseModel):
    reservoir_storage_pct: float = Field(..., ge=0.0, le=100.0)
    rainfall_last_30d_mm: float = Field(..., ge=0.0, le=5000.0)
    avg_temp_c: float = Field(..., ge=5.0, le=55.0)
    water_consumption_mld: float = Field(..., gt=0.0, le=20000.0)
    unresolved_leak_complaints: int = Field(..., ge=0, le=10000)
    month: int = Field(..., ge=1, le=12)


class DemandRequest(BaseModel):
    month: int = Field(..., ge=1, le=12)
    prev_month_demand_mld: float = Field(..., gt=0.0, le=20000.0)
    avg_temp_c: Optional[float] = Field(default=None, ge=5.0, le=55.0)
    monthly_rainfall_mm: Optional[float] = Field(default=None, ge=0.0, le=5000.0)


def build_shortage_factors(req: ShortageRequest, prediction: str) -> List[str]:
    """Generate genuine explanations tied to the exact input features evaluated."""
    factors: List[str] = []
    if req.reservoir_storage_pct < 30.0:
        factors.append("storage_critical")
    elif req.reservoir_storage_pct <= 50.0:
        factors.append("storage_decreasing")
    else:
        factors.append("storage_healthy")

    if req.rainfall_last_30d_mm < 15.0:
        factors.append("rainfall_low")
    elif req.rainfall_last_30d_mm >= 100.0:
        factors.append("rainfall_adequate")

    if req.avg_temp_c >= 30.5:
        factors.append("temperature_elevated")

    if req.water_consumption_mld >= 4250.0:
        factors.append("consumption_high")

    if req.unresolved_leak_complaints >= 10:
        factors.append("leakage_complaints_elevated")

    if not factors:
        factors.append("indicators_stable" if prediction == "Low Risk" else "combined_seasonal_factors")
    return factors


@app.get("/")
def root():
    return {"status": "ok", "service": "Mumbai WRMS ML Service"}


@app.get("/health")
def health():
    return {
        "status": "ok",
        "shortage_model_loaded": shortage_artifact is not None,
        "demand_model_loaded": demand_artifact is not None,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/predict/shortage", dependencies=[Depends(verify_api_key)])
def predict_shortage(req: ShortageRequest):
    if shortage_artifact is None:
        raise HTTPException(status_code=503, detail="Shortage Decision Tree model is not trained/loaded.")

    model = shortage_artifact["model"]
    features = shortage_artifact["features"]
    row = pd.DataFrame(
        [
            {
                "reservoir_storage_pct": req.reservoir_storage_pct,
                "rainfall_last_30d_mm": req.rainfall_last_30d_mm,
                "avg_temp_c": req.avg_temp_c,
                "water_consumption_mld": req.water_consumption_mld,
                "unresolved_leak_complaints": req.unresolved_leak_complaints,
                "month": req.month,
            }
        ]
    )[features]

    pred = str(model.predict(row)[0])
    probs = {}
    if hasattr(model, "predict_proba"):
        raw_probs = model.predict_proba(row)[0]
        probs = {str(cls): round(float(p), 3) for cls, p in zip(model.classes_, raw_probs)}

    return {
        "predicted_risk": pred,
        "probabilities": probs,
        "contributing_factors": build_shortage_factors(req, pred),
        "inputs_used": req.model_dump(),
        "predicted_at": datetime.now(timezone.utc).isoformat(),
        "algorithm": shortage_artifact["algorithm"],
        "max_depth": shortage_artifact["max_depth"],
        "disclaimer": shortage_artifact["disclaimer"],
    }


@app.post("/predict/demand", dependencies=[Depends(verify_api_key)])
def predict_demand(req: DemandRequest):
    if demand_artifact is None:
        raise HTTPException(status_code=503, detail="Demand Linear Regression model is not trained/loaded.")

    climate_map = demand_artifact["climate_by_month"]
    climate_defaults = climate_map.get(req.month, {"avg_temp_c": 28.0, "monthly_rainfall_mm": 50.0})

    used_climate_estimate = req.avg_temp_c is None or req.monthly_rainfall_mm is None
    avg_temp = req.avg_temp_c if req.avg_temp_c is not None else float(climate_defaults["avg_temp_c"])
    rain_mm = (
        req.monthly_rainfall_mm
        if req.monthly_rainfall_mm is not None
        else float(climate_defaults["monthly_rainfall_mm"])
    )

    model = demand_artifact["model"]
    features = demand_artifact["features"]
    row = pd.DataFrame(
        [
            {
                "month": req.month,
                "prev_month_demand_mld": req.prev_month_demand_mld,
                "avg_temp_c": avg_temp,
                "monthly_rainfall_mm": rain_mm,
            }
        ]
    )[features]

    # Prevent negative water-demand predictions
    predicted_mld = round(max(0.0, float(model.predict(row)[0])), 1)
    pct_change = round(((predicted_mld - req.prev_month_demand_mld) / req.prev_month_demand_mld) * 100.0, 2)

    return {
        "predicted_demand_mld": predicted_mld,
        "prev_month_demand_mld": round(req.prev_month_demand_mld, 1),
        "change_pct": pct_change,
        "unit": "MLD",
        "inputs_used": {
            "month": req.month,
            "prev_month_demand_mld": req.prev_month_demand_mld,
            "avg_temp_c": round(avg_temp, 2),
            "monthly_rainfall_mm": round(rain_mm, 2),
            "weather_input_is_climate_estimate": used_climate_estimate,
        },
        "predicted_at": datetime.now(timezone.utc).isoformat(),
        "algorithm": demand_artifact["algorithm"],
        "historical_series": demand_artifact["recent_historical_series"],
        "disclaimer": demand_artifact["disclaimer"],
    }


@app.get("/model-info", dependencies=[Depends(verify_api_key)])
def model_info():
    return {
        "shortage_model": {
            "loaded": shortage_artifact is not None,
            "algorithm": shortage_artifact["algorithm"] if shortage_artifact else None,
            "max_depth": shortage_artifact["max_depth"] if shortage_artifact else None,
            "features": shortage_artifact["features"] if shortage_artifact else [],
            "classes": shortage_artifact["classes"] if shortage_artifact else [],
            "metrics": shortage_artifact["metrics"] if shortage_artifact else None,
            "feature_importances": shortage_artifact["feature_importances"] if shortage_artifact else {},
            "tree_rules": shortage_artifact["tree_rules"] if shortage_artifact else "",
            "training_samples": shortage_artifact["training_samples"] if shortage_artifact else 0,
            "test_samples": shortage_artifact["test_samples"] if shortage_artifact else 0,
            "disclaimer": shortage_artifact["disclaimer"] if shortage_artifact else "",
        },
        "demand_model": {
            "loaded": demand_artifact is not None,
            "algorithm": demand_artifact["algorithm"] if demand_artifact else None,
            "features": demand_artifact["features"] if demand_artifact else [],
            "unit": demand_artifact["unit"] if demand_artifact else "MLD",
            "metrics": demand_artifact["metrics"] if demand_artifact else None,
            "coefficients": demand_artifact["coefficients"] if demand_artifact else {},
            "intercept": demand_artifact["intercept"] if demand_artifact else None,
            "training_months": demand_artifact["training_months"] if demand_artifact else 0,
            "test_months": demand_artifact["test_months"] if demand_artifact else 0,
            "disclaimer": demand_artifact["disclaimer"] if demand_artifact else "",
        },
    }
