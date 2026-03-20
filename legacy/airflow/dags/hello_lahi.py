"""Sample DAG to verify Airflow is working."""

from datetime import datetime

from airflow import DAG
from airflow.operators.python import PythonOperator


def hello_lahi():
    """Simple test function."""
    print("Hello from LAHI! Airflow is running.")
    return "Success"


with DAG(
    dag_id="hello_lahi",
    description="Test DAG to verify Airflow setup",
    start_date=datetime(2024, 1, 1),
    schedule=None,  # Manual trigger only
    catchup=False,
    tags=["test", "lahi"],
) as dag:
    hello_task = PythonOperator(
        task_id="say_hello",
        python_callable=hello_lahi,
    )
