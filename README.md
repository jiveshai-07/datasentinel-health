# DataSentinel Health

Checks patient data before an AI model learns from it.

**Pipeline:** Kafka → Spark → quality gate → model training (MLflow) → web app

- Finds missing, invalid and duplicate records, and removes names
- Checks a diabetes risk model for bias (by sex) and tests drift detection
- Installable web app for phone and laptop that works offline

The hosted app shows exported pipeline results and checks CSV files inside the browser.
Kafka and Spark run locally.

## Run
    docker compose up -d
    py get_real_data.py
    py producer.py
    docker compose run --rm spark
    py train.py
    py export_web.py
    cd web && npm install && npm run dev

Data: CDC Diabetes Health Indicators (UCI, id 891). Patient names are made up.
This is a study project, not a medical tool.
