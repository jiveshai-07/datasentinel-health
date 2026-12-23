"""Creates made-up patient data with deliberate errors (column names follow the CDC diabetes dataset)."""
import csv, random
from pathlib import Path

random.seed(42)  # same data every run

rows = []
for i in range(1, 1001):
    rows.append({
        "patient_id": f"P{i:04d}",
        "name": f"Patient {i}",
        "Age": random.randint(1, 13),        # CDC age group, 1 to 13
        "Sex": random.randint(0, 1),
        "BMI": random.randint(16, 45),
        "HighBP": random.randint(0, 1),
        "HighChol": random.randint(0, 1),
        "Diabetes_binary": int(random.random() < 0.15),
    })

# Break the data on purpose
bad = random.sample(range(1000), 60)
for i in bad[:30]:
    rows[i]["BMI"] = ""                      # 30 missing values
for i in bad[30:45]:
    rows[i]["Age"] = 250                     # 15 impossible ages
for i in bad[45:]:
    rows[i]["BMI"] = 900                     # 15 impossible BMI values
rows += [dict(r) for r in random.sample(rows, 20)]  # 20 duplicate rows

Path("data").mkdir(exist_ok=True)
with open("data/patients.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=rows[0].keys())
    writer.writeheader()
    writer.writerows(rows)

print(f"Created data/patients.csv with {len(rows)} rows")
