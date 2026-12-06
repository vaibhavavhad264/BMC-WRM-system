"""Self-contained unit tests for ml-service (zero extra dependencies)."""

import os
from fastapi import HTTPException
from pydantic import ValidationError
from main import (
    DemandRequest,
    ShortageRequest,
    health,
    model_info,
    predict_demand,
    predict_shortage,
    verify_api_key,
)


def test_health_endpoint():
    data = health()
    assert data["status"] == "ok"
    assert data["shortage_model_loaded"] is True
    assert data["demand_model_loaded"] is True


def test_predict_shortage_valid():
    req = ShortageRequest(
        reservoir_storage_pct=24.5,
        rainfall_last_30d_mm=2.0,
        avg_temp_c=31.8,
        water_consumption_mld=4380.0,
        unresolved_leak_complaints=14,
        month=5,
    )
    data = predict_shortage(req)
    assert data["predicted_risk"] in ("Low Risk", "Moderate Risk", "High Risk")
    assert "storage_critical" in data["contributing_factors"]
    assert data["algorithm"] == "DecisionTreeClassifier"


def test_predict_shortage_validation_error():
    raised = False
    try:
        ShortageRequest(
            reservoir_storage_pct=150.0,  # out of [0, 100]
            rainfall_last_30d_mm=0.0,
            avg_temp_c=29.0,
            water_consumption_mld=4000.0,
            unresolved_leak_complaints=2,
            month=4,
        )
    except ValidationError:
        raised = True
    assert raised is True


def test_predict_demand_valid_and_climate_fallback():
    req = DemandRequest(month=5, prev_month_demand_mld=4280.0)
    data = predict_demand(req)
    assert data["predicted_demand_mld"] > 3000
    assert data["inputs_used"]["weather_input_is_climate_estimate"] is True
    assert len(data["historical_series"]) > 0
    assert data["algorithm"] == "LinearRegression"


def test_model_info_endpoint():
    data = model_info()
    assert data["shortage_model"]["loaded"] is True
    assert data["demand_model"]["loaded"] is True
    assert "accuracy" in data["shortage_model"]["metrics"]
    assert "r2_score" in data["demand_model"]["metrics"]


def test_api_key_guard():
    prev = os.environ.get("ML_SERVICE_API_KEY")
    try:
        # Unset -> open locally
        os.environ.pop("ML_SERVICE_API_KEY", None)
        verify_api_key(None)

        # Set -> mismatch raises 401
        os.environ["ML_SERVICE_API_KEY"] = "test-secret-123"
        rejected = False
        try:
            verify_api_key("wrong-key")
        except HTTPException as exc:
            rejected = exc.status_code == 401
        assert rejected is True

        # Matching key passes
        verify_api_key("test-secret-123")
    finally:
        if prev is None:
            os.environ.pop("ML_SERVICE_API_KEY", None)
        else:
            os.environ["ML_SERVICE_API_KEY"] = prev


if __name__ == "__main__":
    test_health_endpoint()
    test_predict_shortage_valid()
    test_predict_shortage_validation_error()
    test_predict_demand_valid_and_climate_fallback()
    test_model_info_endpoint()
    test_api_key_guard()
    print("ALL_ML_SERVICE_TESTS_PASSED")
