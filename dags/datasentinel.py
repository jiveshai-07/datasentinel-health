"""DataSentinel pipeline: runs every step in order."""
from datetime import datetime, timedelta

from airflow.providers.standard.operators.bash import BashOperator
from airflow.sdk import DAG

PY = "cd /work && /home/airflow/pipeline/bin/python"
SPARK = (
    "cd /work && PYSPARK_PYTHON=/home/airflow/pipeline/bin/python "
    "/home/airflow/pipeline/bin/spark-submit --master 'local[2]' --driver-memory 1g "
    "--conf spark.sql.shuffle.partitions=4 --conf spark.ui.showConsoleProgress=false "
    "--conf spark.jars.ivy=/tmp/ivy "
    "--jars $(ls /opt/sparkjars/jars/*.jar | paste -sd,) spark_job.py"
)

with DAG(
    dag_id="datasentinel_pipeline",
    start_date=datetime(2026, 12, 1),
    schedule=None,          # run it by hand; "@daily" would run it every day
    catchup=False,
    max_active_runs=1,
    default_args={"retries": 1, "retry_delay": timedelta(seconds=30)},
) as dag:
    steps = [
        BashOperator(task_id="reset_topic", bash_command=f"{PY} reset_topic.py"),
        BashOperator(task_id="ingest_to_kafka", bash_command=f"{PY} producer.py"),
        BashOperator(task_id="clean_with_spark", bash_command=SPARK),
        BashOperator(task_id="quality_gate_and_train", bash_command=f"{PY} train.py"),
        BashOperator(task_id="export_to_web", bash_command=f"{PY} export_web.py"),
    ]
    for before, after in zip(steps, steps[1:]):
        before >> after
