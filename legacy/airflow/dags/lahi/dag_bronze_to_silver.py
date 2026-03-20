"""
LAHI Bronze to Silver DAG

Reads CSV files from landing zone, parses and normalizes data,
and loads into silver layer tables in PostgreSQL.

This same code works locally (filesystem) and in QA/PROD (S3 + Aurora).
"""

import csv
import hashlib
import os
from datetime import datetime
from pathlib import Path
from typing import Any

from airflow import DAG
from airflow.decorators import task
from airflow.providers.postgres.hooks.postgres import PostgresHook
from airflow.providers.postgres.operators.postgres import PostgresOperator


def parse_date(date_str: str) -> str | None:
    """Parse date string in M/D/YY format to YYYY-MM-DD."""
    if not date_str or date_str.strip() == '':
        return None
    try:
        dt = datetime.strptime(date_str.strip(), '%m/%d/%y')
        return dt.strftime('%Y-%m-%d')
    except ValueError:
        return None


def parse_decimal(value: str) -> float | None:
    """Parse decimal value, handling empty strings."""
    if not value or value.strip() == '' or value.strip() == 'N/A':
        return None
    try:
        return float(value.replace(',', '').replace('$', ''))
    except ValueError:
        return None


def parse_int(value: str) -> int | None:
    """Parse integer value, handling empty strings."""
    if not value or value.strip() == '' or value.strip() == 'N/A':
        return None
    try:
        return int(value.replace(',', ''))
    except ValueError:
        return None


@task
def detect_landing_files() -> list[str]:
    """Find CSV files in the landing zone."""
    storage_type = os.environ.get('STORAGE_TYPE', 'local')
    
    if storage_type == 'local':
        storage_path = os.environ.get('STORAGE_PATH', '/opt/airflow/data/landing')
        landing_path = Path(storage_path)
        files = list(landing_path.glob('*.csv'))
        return [str(f) for f in files]
    else:
        # S3 implementation for QA/PROD
        from airflow.providers.amazon.aws.hooks.s3 import S3Hook
        hook = S3Hook(aws_conn_id='aws_default')
        bucket = os.environ['S3_BUCKET']
        prefix = os.environ.get('S3_PREFIX', 'landing/')
        keys = hook.list_keys(bucket, prefix=prefix) or []
        return [k for k in keys if k.endswith('.csv')]


@task
def parse_and_load_filings(file_path: str) -> dict[str, Any]:
    """
    Parse CSV file and load into silver tables.
    Returns metadata about the load.
    """
    storage_type = os.environ.get('STORAGE_TYPE', 'local')
    
    # Read the CSV file
    if storage_type == 'local':
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()
    else:
        from airflow.providers.amazon.aws.hooks.s3 import S3Hook
        hook = S3Hook(aws_conn_id='aws_default')
        bucket = os.environ['S3_BUCKET']
        content = hook.read_key(file_path, bucket)
    
    # Compute source hash
    source_hash = hashlib.md5(content.encode()).hexdigest()
    
    # Parse CSV
    reader = csv.DictReader(content.splitlines())
    rows = list(reader)
    
    if not rows:
        return {'status': 'empty', 'rows': 0, 'file': file_path}
    
    # Get Postgres connection
    pg_hook = PostgresHook(postgres_conn_id='lahi_postgres')
    conn = pg_hook.get_conn()
    cursor = conn.cursor()
    
    # Track unique carriers and insert/update them
    carriers = set()
    for row in rows:
        company_name = row.get('company_name', '').strip()
        if company_name:
            carriers.add(company_name)
    
    # Upsert carriers
    for carrier_name in carriers:
        cursor.execute("""
            INSERT INTO silver.stg_carriers (name, last_seen_at)
            VALUES (%s, CURRENT_TIMESTAMP)
            ON CONFLICT (name) DO UPDATE SET
                last_seen_at = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
        """, (carrier_name,))
    
    # Load filings
    filings_loaded = 0
    for row in rows:
        company_name = row.get('company_name', '').strip()
        if not company_name:
            continue
        
        # Get carrier_id
        cursor.execute(
            "SELECT carrier_id FROM silver.stg_carriers WHERE name = %s",
            (company_name,)
        )
        carrier_result = cursor.fetchone()
        carrier_id = carrier_result[0] if carrier_result else None
        
        # Parse fields
        filing_number = row.get('filing_number', '').strip()
        serff_tracking = row.get('serff_tracking_number', '').strip()
        company_ref = row.get('company_reference', '').strip()
        description = row.get('description', '').strip()
        filing_provision = row.get('filing_provision', '').strip()
        filing_status = row.get('filing_status', '').strip()
        
        date_received = parse_date(row.get('date_received', ''))
        action_date = parse_date(row.get('action_date', ''))
        effective_new = parse_date(row.get('effective_date_new', ''))
        effective_renewal = parse_date(row.get('effective_date_renewal', ''))
        
        requested_pct = parse_decimal(row.get('requested_pct', ''))
        final_pct = parse_decimal(row.get('final_pct', ''))
        requested_dollars = parse_decimal(row.get('requested_dollars', ''))
        final_dollars = parse_decimal(row.get('final_dollars', ''))
        policyholders = parse_int(row.get('policyholders', ''))
        
        # Upsert filing
        cursor.execute("""
            INSERT INTO silver.stg_filings (
                filing_number, serff_tracking_number, carrier_id, company_name,
                company_reference, description, filing_provision, filing_status,
                date_received, action_date, effective_date_new, effective_date_renewal,
                requested_change_pct, final_change_pct, 
                requested_impact_dollars, final_impact_dollars,
                policyholders_affected, source_hash
            ) VALUES (
                %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s
            )
            ON CONFLICT (filing_number, company_name) DO UPDATE SET
                serff_tracking_number = EXCLUDED.serff_tracking_number,
                description = EXCLUDED.description,
                filing_provision = EXCLUDED.filing_provision,
                filing_status = EXCLUDED.filing_status,
                action_date = EXCLUDED.action_date,
                final_change_pct = EXCLUDED.final_change_pct,
                final_impact_dollars = EXCLUDED.final_impact_dollars,
                source_hash = EXCLUDED.source_hash,
                updated_at = CURRENT_TIMESTAMP
        """, (
            filing_number, serff_tracking, carrier_id, company_name,
            company_ref, description, filing_provision, filing_status,
            date_received, action_date, effective_new, effective_renewal,
            requested_pct, final_pct, requested_dollars, final_dollars,
            policyholders, source_hash
        ))
        filings_loaded += 1
    
    conn.commit()
    cursor.close()
    conn.close()
    
    return {
        'status': 'success',
        'file': file_path,
        'source_hash': source_hash,
        'carriers_found': len(carriers),
        'filings_loaded': filings_loaded
    }


@task
def log_ingestion_result(results: list[dict]) -> None:
    """Log ingestion results and print summary."""
    total_filings = sum(r.get('filings_loaded', 0) for r in results)
    total_carriers = sum(r.get('carriers_found', 0) for r in results)
    
    print(f"=== Ingestion Complete ===")
    print(f"Files processed: {len(results)}")
    print(f"Total carriers: {total_carriers}")
    print(f"Total filings loaded: {total_filings}")
    
    for result in results:
        print(f"  - {result.get('file')}: {result.get('filings_loaded', 0)} filings, status={result.get('status')}")


with DAG(
    dag_id='lahi_bronze_to_silver',
    description='Parse CSV files from landing zone and load into silver layer',
    start_date=datetime(2024, 1, 1),
    schedule=None,  # Manual trigger for now
    catchup=False,
    tags=['lahi', 'etl', 'bronze', 'silver'],
) as dag:
    
    files = detect_landing_files()
    
    # Map over files to parse and load each one
    load_results = parse_and_load_filings.expand(file_path=files)
    
    log_results = log_ingestion_result(load_results)
