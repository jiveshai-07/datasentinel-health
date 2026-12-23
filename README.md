# 🛡️ DataSentinel Health

**Checks patient data before an AI model learns from it.**

🔗 **Live app:** https://jiveshai-07.github.io/datasentinel-health/

## The problem
An AI model learns whatever it is given. Missing, impossible or repeated patient records can lead to wrong predictions.

## What it does
- Runs the whole pipeline in order with **Apache Airflow**
- Streams patient records through **Apache Kafka**
- Cleans them with **Apache Spark**: finds missing, invalid and duplicate records and removes names
- Blocks model training when a batch has too many bad records (quality gate)
- Trains and compares two diabetes risk models, tracked with **MLflow**
- Checks the model for bias by sex and tests data drift detection (PSI)
- Demonstrates **federated learning** (federated averaging) across three simulated hospitals
- Shows the results in a responsive, installable web app that works offline

## Architecture
    Patient data → Kafka → Spark → Quality gate → Model training (MLflow) → Web app

## Web app features
- Dashboard with quality results and pipeline steps
- CSV checker that runs in the browser, so files are never uploaded
- Model comparison, bias and drift views
- Diabetes risk estimate
- Offline assistant (TF-IDF and cosine similarity)
- Light and dark themes, and a demo login stored only on the device

## Latest pipeline run
| Records received | Clean | Quarantined | Duplicates removed |
|---|---|---|---|
| 20,400 | 18,800 | 1,200 | 400 |

Errors and duplicates were added on purpose to test the checks.

## Tech stack
Python, Apache Airflow, Apache Kafka, Apache Spark, Docker, pandas, scikit-learn, MLflow, React, Vite, PWA, GitHub Actions

## Run locally
You need Python, Node.js and Docker Desktop. Commands are for Windows.

    py -m pip install ucimlrepo pandas pyarrow scikit-learn mlflow kafka-python
    docker compose up -d
    py get_real_data.py
    py producer.py
    docker compose run --rm spark
    py train.py
    py federated.py
    py export_web.py
    cd web
    npm install
    npm run dev

## Run with Airflow
Run the steps above once first: the Spark step saves the Kafka connector that Airflow reuses.

    docker compose --profile airflow up -d --build

Open http://localhost:18080 and trigger `datasentinel_pipeline`:

    reset topic → ingest to Kafka → clean with Spark → train → export to web

If Airflow cannot replace the old output files, run:

    docker compose --profile airflow exec -u root airflow bash -c "rm -rf /work/data/silver /work/data/quarantine /work/data/spark_report.json && chmod -R a+rwX /work/data /work/web/public /work/mlflow.db"

## Data
[CDC Diabetes Health Indicators](https://archive.ics.uci.edu/dataset/891/cdc+diabetes+health+indicators) from the UCI repository. Patient names are made up.

## Limitations
- The live site shows exported results. Kafka and Spark run locally, not online.
- The login is a demo, not real security.
- This is a study project. It is not a medical tool and does not give medical advice.
