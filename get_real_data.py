"""Downloads the real CDC diabetes data, takes 20,000 patients and injects errors."""
import random
from pathlib import Path

import pandas as pd
from ucimlrepo import fetch_ucirepo

COLUMNS = ["Age", "Sex", "BMI", "HighBP", "HighChol"]

print("Downloading CDC data (needs internet)...")
cdc = fetch_ucirepo(id=891)
full = pd.concat([cdc.data.features[COLUMNS], cdc.data.targets["Diabetes_binary"]], axis=1)

df = full.sample(20000, random_state=42).reset_index(drop=True).astype(object)
df.insert(0, "patient_id", [f"P{i:05d}" for i in range(1, len(df) + 1)])
df.insert(1, "name", [f"Patient {i}" for i in range(1, len(df) + 1)])   # made-up names

random.seed(42)
bad = random.sample(range(len(df)), 1200)
df.loc[bad[:600], "BMI"] = ""      # missing
df.loc[bad[600:900], "Age"] = 250  # impossible age
df.loc[bad[900:], "BMI"] = 900     # impossible BMI
df = pd.concat([df, df.sample(400, random_state=1)])   # duplicates

Path("data").mkdir(exist_ok=True)
df.to_csv("data/patients.csv", index=False)
print(f"Saved data/patients.csv with {len(df)} rows")
