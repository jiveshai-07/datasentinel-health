"""Checks the patient file, hides names, and separates good rows from bad rows."""
import json
import pandas as pd

# Allowed range for each column
RULES = {
    "Age": (1, 13),
    "Sex": (0, 1),
    "BMI": (10, 100),
    "HighBP": (0, 1),
    "HighChol": (0, 1),
    "Diabetes_binary": (0, 1),
}

df = pd.read_csv("data/patients.csv")
total = len(df)

duplicate = df.duplicated()
missing = df[list(RULES)].isna().any(axis=1)
invalid = pd.Series(False, index=df.index)
for column, (low, high) in RULES.items():
    values = pd.to_numeric(df[column], errors="coerce")
    invalid |= df[column].notna() & ~values.between(low, high)

bad = duplicate | missing | invalid

safe = df.drop(columns=["name"])             # privacy: remove names
safe[~bad].to_csv("data/clean.csv", index=False)
safe[bad].to_csv("data/quarantine.csv", index=False)

report = {
    "total_rows": total,
    "duplicate_rows": int(duplicate.sum()),
    "rows_with_missing_values": int(missing.sum()),
    "rows_with_invalid_values": int(invalid.sum()),
    "good_rows": int((~bad).sum()),
    "bad_rows": int(bad.sum()),
    "quality_score": round(100 * (~bad).sum() / total, 1),
}
with open("data/report.json", "w") as f:
    json.dump(report, f, indent=2)

print(json.dumps(report, indent=2))
