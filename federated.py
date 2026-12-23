"""Federated learning demo: three pretend hospitals train one model without sharing patient records."""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split

FEATURES = ["Age", "Sex", "BMI", "HighBP", "HighChol"]
TARGET = "Diabetes_binary"
NAMES = ["Hospital A (younger patients)", "Hospital B (mixed)", "Hospital C (older patients)"]
ROUNDS, LOCAL_STEPS, RATE = 20, 10, 0.5
rng = np.random.default_rng(42)

df = pd.read_parquet("data/silver/patients")
train, test = train_test_split(df, test_size=0.25, stratify=df[TARGET], random_state=42)

# 1. Split patients between hospitals. Age decides which hospital is more likely.
chance = np.select(
    [(train["Age"] <= 6).to_numpy()[:, None], (train["Age"] >= 10).to_numpy()[:, None]],
    [np.array([0.7, 0.2, 0.1]), np.array([0.1, 0.2, 0.7])],
    default=np.array([0.2, 0.6, 0.2]),
)
owner = (rng.random(len(train))[:, None] > chance.cumsum(axis=1)).sum(axis=1).clip(0, 2)
hospitals = [train[owner == i] for i in range(3)]

# 2. Agree on a common scale. Hospitals share only counts and sums, never records.
count = sum(len(h) for h in hospitals)
mean = sum(h[FEATURES].sum() for h in hospitals) / count
std = np.sqrt(sum((h[FEATURES] ** 2).sum() for h in hospitals) / count - mean ** 2)


def prepare(data):
    x = ((data[FEATURES] - mean) / std).to_numpy(dtype=float)
    return np.column_stack([np.ones(len(x)), x]), data[TARGET].to_numpy(dtype=float)


def learn(weights, x, y, steps):
    """Logistic regression trained with gradient descent."""
    for _ in range(steps):
        predicted = 1 / (1 + np.exp(-x @ weights))
        weights = weights - RATE * x.T @ (predicted - y) / len(y)
    return weights


x_test, y_test = prepare(test)
auc = lambda w: round(float(roc_auc_score(y_test, x_test @ w)), 4)
local = [prepare(h) for h in hospitals]
start = np.zeros(len(FEATURES) + 1)

# 3. Each hospital alone
alone = [auc(learn(start, x, y, ROUNDS * LOCAL_STEPS)) for x, y in local]

# 4. Federated averaging: send the model out, train locally, average the weights
weights, history = start, []
sizes = [len(y) for _, y in local]
for _ in range(ROUNDS):
    updates = [learn(weights, x, y, LOCAL_STEPS) for x, y in local]
    weights = np.average(updates, axis=0, weights=sizes)
    history.append(auc(weights))

# 5. For comparison only: all records in one place
together = auc(learn(start, *prepare(train), ROUNDS * LOCAL_STEPS))

report = {
    "hospitals": [{"name": n, "patients": len(h), "alone_auc": a} for n, h, a in zip(NAMES, hospitals, alone)],
    "federated_auc": history[-1],
    "central_auc": together,
    "rounds": ROUNDS,
    "history": history,
}
Path("data/federated_report.json").write_text(json.dumps(report, indent=2))

# 6. Show it in the web app
web = Path("web/public/results.json")
results = json.loads(web.read_text())
results["federated"] = report
web.write_text(json.dumps(results, indent=2))

for h in report["hospitals"]:
    print(f"{h['name']:32} {h['patients']:6} patients   alone AUC {h['alone_auc']}")
print(f"Federated (records never shared)   AUC {report['federated_auc']}")
print(f"All records together (comparison)  AUC {report['central_auc']}")
