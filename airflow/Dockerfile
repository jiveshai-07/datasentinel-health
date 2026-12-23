FROM apache/airflow:3.4.1
USER root
RUN apt-get update && apt-get install -y --no-install-recommends default-jre-headless procps \
    && rm -rf /var/lib/apt/lists/*
USER airflow
RUN python -m venv /home/airflow/pipeline \
    && PIP_USER=false /home/airflow/pipeline/bin/pip install --no-cache-dir \
       pyspark==4.0.2 kafka-python pandas pyarrow scikit-learn mlflow==3.19.0 joblib
