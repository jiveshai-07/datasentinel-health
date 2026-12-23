"""Trains a diabetes risk model on clean data, with a quality gate, MLflow, drift and bias checks."""
import json
import sys

import joblib
import mlflow
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import recall_score, roc_auc_score
from sklearn.model_selection import train_test_split

FEATURES = ["Age", "Sex", "BMI", "HighBP", "HighChol"]
TARGET = "Diabetes_binary"
MAX_BAD_PERCENT = 10


def psi(old, new):
    """Population Stability Index: above 0.2 usually means the data has changed a lot."""
    edges = np.unique(np.quantile(old, np.linspace(0, 1, 11)))
    edges = np.concatenate([[-np.inf], edges[1:-1], [np.inf]])
    a = np.clip(np.histogram(old, edges)[0] / len(old), 1e-4, None)
    b = np.clip(np.histogram(new, edges)[0] / len(new), 1e-4, None)
    return float(np.sum((b - a) * np.log(b / a)))


# 1. Quality gate: do not train on a bad batch
with open("data/spark_report.json") as f:
    quality = json.load(f)
checked = quality["clean_records"] + quality["bad_records"]
bad_percent = 100 * quality["bad_records"] / checked
print(f"Bad records: {bad_percent:.1f}% (limit {MAX_BAD_PERCENT}%)")
if bad_percent > MAX_BAD_PERCENT:
    sys.exit("QUALITY GATE FAILED: model was not retrained.")

# 2. Train two models and track both in MLflow
df = pd.read_parquet("data/silver/patients")
X_train, X_test, y_train, y_test = train_test_split(
    df[FEATURES], df[TARGET], test_size=0.25, stratify=df[TARGET], random_state=42)

mlflow.set_tracking_uri("sqlite:///mlflow.db")
mlflow.set_experiment("diabetes-risk")
models = {
    "logistic_regression": LogisticRegression(class_weight="balanced", max_iter=1000),
    "gradient_boosting": HistGradientBoostingClassifier(
        class_weight="balanced", max_depth=3, learning_rate=0.05, random_state=42),
}
results = {}
for name, model in models.items():
    with mlflow.start_run(run_name=name):
        model.fit(X_train, y_train)
        auc = roc_auc_score(y_test, model.predict_proba(X_test)[:, 1])
        recall = recall_score(y_test, model.predict(X_test))
        mlflow.log_param("model", name)
        mlflow.log_param("training_rows", len(X_train))
        mlflow.log_metrics({"roc_auc": auc, "recall": recall})
        results[name] = {"roc_auc": round(float(auc), 3), "recall": round(float(recall), 3)}

best = max(results, key=lambda n: results[n]["roc_auc"])
joblib.dump(models[best], "data/model.joblib")

# 3. Bias check: does the model work equally well for both sexes?
predicted = models[best].predict(X_test)
bias = {}
for value, label in [(0, "female"), (1, "male")]:
    group = (X_test["Sex"] == value).to_numpy()
    bias[label] = {
        "recall": round(float(recall_score(y_test[group], predicted[group])), 3),
        "flagged_percent": round(float(100 * predicted[group].mean()), 1),
    }

# 4. Drift check: a normal batch, and a simulated batch of older, heavier patients
shifted = X_test.assign(Age=(X_test["Age"] + 3).clip(upper=13), BMI=X_test["BMI"] + 5)
drift = {
    column: {
        "normal_batch": round(psi(X_train[column], X_test[column]), 3),
        "shifted_batch": round(psi(X_train[column], shifted[column]), 3),
    }
    for column in ["Age", "BMI"]
}

report = {"models": results, "best_model": best, "bias": bias, "drift": drift}
with open("data/model_report.json", "w") as f:
    json.dump(report, f, indent=2)
print(json.dumps(report, indent=2))
