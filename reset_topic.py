"""Empties the Kafka topic so each pipeline run counts only its own records."""
import time

from kafka.admin import KafkaAdminClient

admin = KafkaAdminClient(bootstrap_servers="localhost:9092")
if "patients.raw" in admin.list_topics():
    admin.delete_topics(["patients.raw"])
    time.sleep(5)
    print("Old records removed")
admin.close()
