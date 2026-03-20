"""
LAHI Insurance Rates ETL DAG

This DAG demonstrates the ETL pattern:
1. Creates tables in the warehouse schema
2. Loads sample insurance rate data
3. Same code will run against Aurora Postgres in QA/PROD
"""

from datetime import datetime

from airflow import DAG
from airflow.providers.postgres.operators.postgres import PostgresOperator
from airflow.operators.python import PythonOperator


# SQL to create the rate filings table
CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS warehouse.rate_filings (
    id SERIAL PRIMARY KEY,
    filing_id VARCHAR(50) UNIQUE NOT NULL,
    company_name VARCHAR(200) NOT NULL,
    filing_type VARCHAR(50),
    product_type VARCHAR(100),
    rate_change_percent DECIMAL(5,2),
    effective_date DATE,
    status VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rate_filings_company ON warehouse.rate_filings(company_name);
CREATE INDEX IF NOT EXISTS idx_rate_filings_effective_date ON warehouse.rate_filings(effective_date);
"""

# Sample Louisiana insurance rate filings
INSERT_SAMPLE_DATA_SQL = """
INSERT INTO warehouse.rate_filings (filing_id, company_name, filing_type, product_type, rate_change_percent, effective_date, status)
VALUES 
    ('LAHI-2024-001', 'Louisiana Citizens Property', 'Rate Increase', 'Homeowners HO-3', 12.50, '2024-06-01', 'Approved'),
    ('LAHI-2024-002', 'State Farm Fire and Casualty', 'Rate Increase', 'Homeowners HO-3', 8.75, '2024-07-01', 'Approved'),
    ('LAHI-2024-003', 'Allstate Insurance Company', 'Rate Increase', 'Homeowners HO-3', 15.20, '2024-05-15', 'Pending'),
    ('LAHI-2024-004', 'USAA Casualty Insurance', 'Rate Decrease', 'Homeowners HO-3', -2.30, '2024-08-01', 'Approved'),
    ('LAHI-2024-005', 'Lighthouse Property Insurance', 'Rate Increase', 'Homeowners HO-3', 22.00, '2024-04-01', 'Approved'),
    ('LAHI-2024-006', 'Southern Fidelity Insurance', 'Rate Increase', 'Homeowners HO-3', 18.50, '2024-06-15', 'Withdrawn'),
    ('LAHI-2024-007', 'ASI Preferred Insurance', 'Rate Increase', 'Homeowners HO-5', 9.80, '2024-09-01', 'Under Review'),
    ('LAHI-2024-008', 'Centauri Specialty Insurance', 'Rate Increase', 'Homeowners HO-3', 25.00, '2024-03-01', 'Approved')
ON CONFLICT (filing_id) DO UPDATE SET
    rate_change_percent = EXCLUDED.rate_change_percent,
    status = EXCLUDED.status,
    updated_at = CURRENT_TIMESTAMP;
"""

VERIFY_DATA_SQL = """
SELECT 
    COUNT(*) as total_filings,
    ROUND(AVG(rate_change_percent)::numeric, 2) as avg_rate_change,
    COUNT(*) FILTER (WHERE status = 'Approved') as approved_count
FROM warehouse.rate_filings;
"""


def log_results(**context):
    """Log the ETL results."""
    ti = context['ti']
    results = ti.xcom_pull(task_ids='verify_data')
    print(f"ETL Complete!")
    print(f"Results: {results}")


with DAG(
    dag_id="insurance_rates_etl",
    description="Load Louisiana insurance rate filings into warehouse",
    start_date=datetime(2024, 1, 1),
    schedule=None,  # Manual trigger for now
    catchup=False,
    tags=["lahi", "etl", "insurance"],
) as dag:

    create_table = PostgresOperator(
        task_id="create_table",
        postgres_conn_id="lahi_postgres",
        sql=CREATE_TABLE_SQL,
    )

    load_data = PostgresOperator(
        task_id="load_sample_data",
        postgres_conn_id="lahi_postgres",
        sql=INSERT_SAMPLE_DATA_SQL,
    )

    verify_data = PostgresOperator(
        task_id="verify_data",
        postgres_conn_id="lahi_postgres",
        sql=VERIFY_DATA_SQL,
    )

    log_task = PythonOperator(
        task_id="log_results",
        python_callable=log_results,
    )

    create_table >> load_data >> verify_data >> log_task
