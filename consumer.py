"""Reads records from Kafka, checks each one and sorts it into clean or quarantine."""
import json
from kafka import KafkaConsumer, KafkaProducer

RULES = {
    "Age": (1, 13),
    "Sex": (0, 1),
    "BMI": (10, 100),
    "HighBP": (0, 1),
    "HighChol": (0, 1),
    "Diabetes_binary": (0, 1),
}


def find_problem(row, seen):
    """Returns why a record is bad, or None if it is good."""
    key = json.dumps(row, sort_keys=True)
    if key in seen:
        return "duplicate record"
    seen.add(key)
    for column, (low, high) in RULES.items():
        value = row.get(column, "")
        if value == "":
            return f"missing {column}"
        try:
            number = float(value)
        except ValueError:
            return f"{column} is not a number"
        if not low <= number <= high:
            return f"invalid {column}: {value}"
    return None


consumer = KafkaConsumer(
    "patients.raw",
    bootstrap_servers="localhost:9092",
    group_id="quality-checker",
    auto_offset_reset="earliest",
    consumer_timeout_ms=15000,   # stop after 15 quiet seconds
    value_deserializer=lambda data: json.loads(data.decode()),
)
producer = KafkaProducer(
    bootstrap_servers="localhost:9092",
    value_serializer=lambda row: json.dumps(row).encode(),
)

seen = set()
clean = bad = 0
print("Checking records...")
for message in consumer:
    row = message.value
    problem = find_problem(row, seen)
    row.pop("name", None)        # privacy: remove the name
    if problem:
        bad += 1
        producer.send("patients.quarantine", {**row, "problem": problem})
        if bad <= 5:
            print(f"BAD  {row['patient_id']}: {problem}")
    else:
        clean += 1
        producer.send("patients.clean", row)

producer.flush()
consumer.close()
print(f"Clean: {clean}   Quarantined: {bad}")
