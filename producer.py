"""Sends patient records to Kafka one by one, like a hospital system would."""
import csv
import json
from kafka import KafkaProducer

producer = KafkaProducer(
    bootstrap_servers="localhost:9092",
    value_serializer=lambda row: json.dumps(row).encode(),
)

count = 0
with open("data/patients.csv", newline="") as f:
    for row in csv.DictReader(f):
        producer.send("patients.raw", row)
        count += 1

producer.flush()
print(f"Sent {count} records to Kafka")
