"""
Train Water-Shortage Risk Prediction Model (DecisionTreeClassifier)
-------------------------------------------------------------------
Uses Scikit-learn's DecisionTreeClassifier (max_depth=4) so the tree remains
simple, transparent, and easy to explain during a viva.
"""

from pathlib import Path
import joblib
import pandas as pd
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, precision_recall_fscore_support
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier, export_text

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "datasets" / "shortage_training_data.csv"
MODELS_DIR = BASE_DIR / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)

FEATURES = [
    "reservoir_storage_pct",
    "rainfall_last_30d_mm",
    "avg_temp_c",
    "water_consumption_mld",
    "unresolved_leak_complaints",
    "month",
]
CLASS_NAMES = ["Low Risk", "Moderate Risk", "High Risk"]


def train():
    df = pd.read_csv(DATA_PATH)
    X = df[FEATURES]
    y = df["risk_label"]

    # Chronological-first split on real-weather base rows + stratified split overall
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, random_state=42, stratify=y
    )

    model = DecisionTreeClassifier(max_depth=4, min_samples_leaf=3, random_state=42)
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    acc = float(accuracy_score(y_test, y_pred))
    precision, recall, f1, _ = precision_recall_fscore_support(
        y_test, y_pred, labels=CLASS_NAMES, average="weighted", zero_division=0
    )
    cm = confusion_matrix(y_test, y_pred, labels=CLASS_NAMES).tolist()
    tree_rules = export_text(model, feature_names=FEATURES)
    importances = {
        feat: round(float(imp), 4)
        for feat, imp in zip(FEATURES, model.feature_importances_)
    }

    print("=== DecisionTreeClassifier Evaluation (Synthetic + Open-Meteo Dataset) ===")
    print(f"Accuracy : {acc:.4f}")
    print(f"Precision: {precision:.4f} | Recall: {recall:.4f} | F1: {f1:.4f}")
    print("Confusion Matrix (Low, Moderate, High):\n", cm)
    print("\nClassification Report:\n", classification_report(y_test, y_pred, labels=CLASS_NAMES, zero_division=0))
    print("Decision Tree Rules:\n", tree_rules)

    artifact = {
        "model": model,
        "features": FEATURES,
        "classes": CLASS_NAMES,
        "algorithm": "DecisionTreeClassifier",
        "max_depth": 4,
        "training_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "total_samples": int(len(df)),
        "metrics": {
            "accuracy": round(acc, 4),
            "precision_weighted": round(float(precision), 4),
            "recall_weighted": round(float(recall), 4),
            "f1_weighted": round(float(f1), 4),
            "confusion_matrix": cm,
            "class_labels": CLASS_NAMES,
        },
        "feature_importances": importances,
        "tree_rules": tree_rules,
        "disclaimer": (
            "Trained using real 5-year Open-Meteo Mumbai weather paired with synthetic water scenarios "
            "derived from configured threshold rules; evaluated on simulated test records, not real-world shortage events."
        ),
    }

    out_file = MODELS_DIR / "shortage_model.joblib"
    joblib.dump(artifact, out_file)
    print(f"Saved Decision Tree model artifact -> {out_file}")


if __name__ == "__main__":
    train()
