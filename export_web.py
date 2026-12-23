"""Copies pipeline results into the web app. Run after train.py."""
import json
from pathlib import Path

import pandas as pd
from sklearn.linear_model import LogisticRegression

FEATURES = ["Age", "Sex", "BMI", "HighBP", "HighChol"]

with open("data/spark_report.json") as f:
    quality = json.load(f)
with open("data/model_report.json") as f:
    model = json.load(f)

# A simple model the browser can run by itself (not class-balanced, so % values are realistic)
df = pd.read_parquet("data/silver/patients")
lr = LogisticRegression(max_iter=1000).fit(df[FEATURES], df["Diabetes_binary"])

result = {
    "sample": False,
    "quality": quality,
    "model": model,
    "predictor": {
        "intercept": float(lr.intercept_[0]),
        "weights": dict(zip(FEATURES, map(float, lr.coef_[0]))),
        "average_percent": float(100 * df["Diabetes_binary"].mean()),
    },
}
fed = Path("data/federated_report.json")
if fed.exists():                      # keep the federated demo on the website
    result["federated"] = json.loads(fed.read_text())

with open("web/public/results.json", "w") as f:
    json.dump(result, f, indent=2)
print("Saved web/public/results.json")
