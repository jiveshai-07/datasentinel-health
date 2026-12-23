"""Spark batch ETL: reads patient records from Kafka and saves them as Parquet files."""
import json

from pyspark.sql import SparkSession, functions as F

RULES = {
    "Age": (1, 13),
    "Sex": (0, 1),
    "BMI": (10, 100),
    "HighBP": (0, 1),
    "HighChol": (0, 1),
    "Diabetes_binary": (0, 1),
}
SCHEMA = "patient_id STRING, name STRING, " + ", ".join(f"{c} STRING" for c in RULES)


def transform(messages):
    """Turns JSON messages into clean rows, bad rows and a report."""
    rows = messages.select(F.from_json("value", SCHEMA).alias("r")).select("r.*")
    total = rows.count()
    unique = rows.dropDuplicates().drop("name")   # privacy: remove names

    problems = []
    for column, (low, high) in RULES.items():
        number = F.expr(f"try_cast({column} AS DOUBLE)")
        problems.append(
            F.when(F.col(column).isNull() | (F.col(column) == ""), F.lit(f"missing {column}"))
             .when(number.isNull() | ~number.between(low, high), F.lit(f"invalid {column}"))
        )
    checked = unique.withColumn("problem", F.concat_ws(", ", *problems)).cache()

    clean = checked.filter("problem = ''").drop("problem")
    for column in RULES:
        clean = clean.withColumn(column, F.col(column).cast("double"))
    bad = checked.filter("problem != ''")

    report = {
        "total_records": total,
        "duplicates_removed": total - checked.count(),
        "clean_records": clean.count(),
        "bad_records": bad.count(),
    }
    return clean, bad, report


def main():
    spark = SparkSession.builder.appName("DataSentinel").getOrCreate()
    spark.sparkContext.setLogLevel("ERROR")

    messages = (spark.read.format("kafka")
                .option("kafka.bootstrap.servers", "localhost:9092")
                .option("subscribe", "patients.raw")
                .option("startingOffsets", "earliest")
                .load()
                .selectExpr("CAST(value AS STRING) AS value"))

    clean, bad, report = transform(messages)
    clean.write.mode("overwrite").parquet("data/silver/patients")
    bad.write.mode("overwrite").parquet("data/quarantine/patients")
    with open("data/spark_report.json", "w") as f:
        json.dump(report, f, indent=2)

    print("\n===== SPARK REPORT =====")
    print(json.dumps(report, indent=2))
    spark.stop()


if __name__ == "__main__":
    main()
