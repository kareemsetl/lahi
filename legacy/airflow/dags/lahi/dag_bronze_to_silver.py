"""
dag_bronze_to_silver.py

Transforms raw CSV data from landing zone into silver layer tables.
- Upserts carriers
- Upserts filings
"""

from datetime import datetime, timedelta
from airflow import DAG
from airflow.operators.python import PythonOperator, ShortCircuitOperator
from airflow.operators.trigger_dagrun import TriggerDagRunOperator
from airflow.providers.postgres.hooks.postgres import PostgresHook
import os
import glob

from lahi.filing_classifier import analyze_filing_impact


default_args = {
    "owner": "lahi",
    "depends_on_past": False,
    "email_on_failure": False,
    "email_on_retry": False,
    "retries": 1,
    "retry_delay": timedelta(minutes=2),
}


def find_unprocessed_files(**context):
    """Find CSV files that haven't been loaded to silver yet.
    
    Prioritizes delta files over full files for incremental processing.
    """
    landing_path = os.environ.get("STORAGE_PATH", "/opt/airflow/data/landing")
    
    # Find delta files first (incremental), then fallback to regular CSVs
    delta_pattern = os.path.join(landing_path, "ldi_homeowners_*_delta.csv")
    delta_files = glob.glob(delta_pattern)
    
    regular_pattern = os.path.join(landing_path, "ldi_homeowners_*.csv")
    all_csv_files = glob.glob(regular_pattern)
    
    # Exclude _full files (raw backups) - only want delta or regular CSVs
    csv_files = [f for f in all_csv_files if '_full.' not in f]
    
    # Prioritize delta files
    if delta_files:
        print(f"Found {len(delta_files)} delta files - using incremental mode")
        csv_files = delta_files
    
    if not csv_files:
        print("No CSV files found")
        return []
    
    # Check which files have been processed
    hook = PostgresHook(postgres_conn_id="lahi_postgres")
    
    try:
        processed = hook.get_records("SELECT DISTINCT source_file FROM silver.ingestion_log")
        processed_files = {r[0] for r in processed} if processed else set()
    except Exception as e:
        print(f"Could not check ingestion log (table may not exist): {e}")
        processed_files = set()
    
    # Filter to unprocessed
    unprocessed = [f for f in csv_files if os.path.basename(f) not in processed_files]
    
    print(f"Found {len(csv_files)} CSV files, {len(unprocessed)} unprocessed")
    
    if unprocessed:
        context["ti"].xcom_push(key="files_to_process", value=unprocessed)
    
    return unprocessed


def extract_product_line(description):
    """Extract product line from filing description."""
    if not description:
        return 'Other'
    desc = description.lower()
    if 'mobile' in desc and 'home' in desc:
        return 'Mobile Homeowners'
    if 'dwelling' in desc:
        return 'Dwelling'
    if 'condo' in desc:
        return 'Condo'
    if 'tenant' in desc or 'renter' in desc:
        return 'Renters'
    if 'home choice' in desc:
        return 'Home Choice'
    if 'homeowner' in desc:
        return 'Homeowners'
    return 'Other'


def table_exists(cursor, schema_name, table_name):
    cursor.execute(
        """
        SELECT EXISTS (
            SELECT 1
            FROM information_schema.tables
            WHERE table_schema = %s AND table_name = %s
        )
        """,
        (schema_name, table_name),
    )
    return bool(cursor.fetchone()[0])


def column_exists(cursor, schema_name, table_name, column_name):
    cursor.execute(
        """
        SELECT EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = %s
              AND table_name = %s
              AND column_name = %s
        )
        """,
        (schema_name, table_name, column_name),
    )
    return bool(cursor.fetchone()[0])


def get_filing_pk_column(cursor):
    for candidate in ("id", "filing_id"):
        if column_exists(cursor, "silver", "stg_filings", candidate):
            return candidate
    return None


def get_classification_fk_column(cursor):
    for candidate in ("filing_id", "id"):
        if column_exists(cursor, "silver", "filing_classifications", candidate):
            return candidate
    return None


def ensure_primary_classification_storage(cursor, classification_fk_column):
    if classification_fk_column != "filing_id":
        return

    # Keep only one primary classification row per filing. Prefer manually-reviewed
    # records when they exist, otherwise keep the most recently updated row.
    cursor.execute(
        """
        DELETE FROM silver.filing_classifications fc
        WHERE EXISTS (
            SELECT 1
            FROM silver.filing_classifications newer
            WHERE newer.filing_id = fc.filing_id
              AND (
                COALESCE(newer.manually_reviewed, FALSE)::int,
                COALESCE(newer.updated_at, newer.created_at),
                newer.id
              ) > (
                COALESCE(fc.manually_reviewed, FALSE)::int,
                COALESCE(fc.updated_at, fc.created_at),
                fc.id
              )
        )
        """
    )

    cursor.execute(
        """
        DELETE FROM silver.filing_classifications fc
        WHERE NOT EXISTS (
            SELECT 1
            FROM silver.stg_filings f
            WHERE f.id = fc.filing_id
        )
        """
    )

    cursor.execute(
        """
        CREATE UNIQUE INDEX IF NOT EXISTS idx_filing_classifications_one_per_filing
        ON silver.filing_classifications (filing_id)
        """
    )


def upsert_filing_classification(cursor, filing_pk_column, classification_fk_column, filing_number, company_name, classification):
    if not filing_pk_column or not classification_fk_column:
        return False

    cursor.execute(
        f"""
        SELECT {filing_pk_column}
        FROM silver.stg_filings
        WHERE filing_number = %s AND company_name = %s
        LIMIT 1
        """,
        (filing_number, company_name),
    )
    filing_row = cursor.fetchone()

    if not filing_row:
        return False

    filing_pk = filing_row[0]
    classification_type = classification["classification_type"]
    confidence_score = classification["confidence_score"]
    classifier_version = classification["classifier_version"]

    cursor.execute(
        f"""
        INSERT INTO silver.filing_classifications (
            {classification_fk_column},
            classification_type,
            confidence_score,
            classifier_version
        ) VALUES (%s, %s, %s, %s)
        ON CONFLICT ({classification_fk_column}) DO UPDATE SET
            classification_type = EXCLUDED.classification_type,
            confidence_score = EXCLUDED.confidence_score,
            classifier_version = EXCLUDED.classifier_version,
            updated_at = NOW()
        """,
        (filing_pk, classification_type, confidence_score, classifier_version),
    )

    return True


def load_to_silver(**context):
    """Load CSV data into silver tables."""
    import pandas as pd
    
    files = context["ti"].xcom_pull(task_ids="find_unprocessed_files", key="files_to_process")
    
    if not files:
        print("No files to process")
        return 0
    
    hook = PostgresHook(postgres_conn_id="lahi_postgres")
    conn = hook.get_conn()
    cursor = conn.cursor()

    # Older environments were created without source_file on stg_filings.
    # Add it lazily so each upserted filing can be traced back to its CSV.
    cursor.execute("""
        ALTER TABLE silver.stg_filings
        ADD COLUMN IF NOT EXISTS source_file TEXT
    """)
    conn.commit()

    classifications_available = table_exists(cursor, "silver", "filing_classifications")
    filing_pk_column = get_filing_pk_column(cursor)
    classification_fk_column = get_classification_fk_column(cursor) if classifications_available else None
    classification_count = 0

    if classifications_available and classification_fk_column:
        ensure_primary_classification_storage(cursor, classification_fk_column)
        conn.commit()
    
    total_inserted = 0
    
    for filepath in files:
        filename = os.path.basename(filepath)
        print(f"Processing {filename}...")
        
        # Read CSV
        df = pd.read_csv(filepath)
        print(f"  Rows in file: {len(df)}")
        
        # Clean data
        df['date_received'] = pd.to_datetime(df['date_received'], errors='coerce')
        df['requested_pct'] = pd.to_numeric(df['requested_pct'], errors='coerce')
        df['final_pct'] = pd.to_numeric(df['final_pct'], errors='coerce')
        df['requested_dollars'] = pd.to_numeric(df['requested_dollars'], errors='coerce')
        df['final_dollars'] = pd.to_numeric(df['final_dollars'], errors='coerce')
        df['policyholders'] = pd.to_numeric(df['policyholders'], errors='coerce')
        
        # Parse effective dates
        def parse_date(val):
            if pd.isna(val) or val == '':
                return None
            try:
                return pd.to_datetime(val, format='%m/%d/%y').date()
            except:
                try:
                    return pd.to_datetime(val).date()
                except:
                    return None
        
        df['effective_date_new'] = df['effective_date_new'].apply(parse_date)
        df['effective_date_renewal'] = df['effective_date_renewal'].apply(parse_date)
        
        rows_inserted = 0
        
        # Insert/update carriers
        unique_companies = df['company_name'].dropna().unique()
        for company in unique_companies:
            cursor.execute("""
                INSERT INTO silver.stg_carriers (name, first_seen_at, last_seen_at)
                VALUES (%s, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                ON CONFLICT (name) DO UPDATE SET
                    last_seen_at = CURRENT_TIMESTAMP,
                    updated_at = NOW()
            """, (company,))
        
        conn.commit()
        print(f"  Upserted {len(unique_companies)} carriers")
        
        # Get carrier IDs
        cursor.execute("SELECT carrier_id, name FROM silver.stg_carriers")
        carrier_map = {row[1]: row[0] for row in cursor.fetchall()}
        
        # Insert filings
        for _, row in df.iterrows():
            if pd.isna(row['company_name']):
                continue
            
            carrier_id = carrier_map.get(row['company_name'])
            
            try:
                description = row['description'] if pd.notna(row.get('description')) else None
                product_line = extract_product_line(description)
                
                # Generate a stable synthetic filing key.
                # Including date prevents recurring yearly program names from overwriting
                # older filings for the same carrier.
                import hashlib
                timestamp_part = (
                    row['date_received'].isoformat()
                    if pd.notna(row['date_received'])
                    else 'unknown-datetime'
                )
                filing_key = f"{row['company_name']}|{timestamp_part}|{description or ''}"
                desc_hash = hashlib.md5(filing_key.encode()).hexdigest()[:16]
                filing_number = desc_hash
                
                cursor.execute("""
                    INSERT INTO silver.stg_filings (
                        filing_number, carrier_id, company_name, date_received, description,
                        requested_change_pct, final_change_pct, 
                        requested_impact_dollars, final_impact_dollars,
                        policyholders_affected, effective_date_new, effective_date_renewal,
                        filing_status, product_line, source_file
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (filing_number, company_name) DO UPDATE SET
                        requested_change_pct = EXCLUDED.requested_change_pct,
                        final_change_pct = EXCLUDED.final_change_pct,
                        requested_impact_dollars = EXCLUDED.requested_impact_dollars,
                        final_impact_dollars = EXCLUDED.final_impact_dollars,
                        policyholders_affected = EXCLUDED.policyholders_affected,
                        filing_status = EXCLUDED.filing_status,
                        product_line = EXCLUDED.product_line,
                        source_file = EXCLUDED.source_file,
                        updated_at = NOW()
                """, (
                    filing_number,
                    carrier_id,
                    row['company_name'],
                    row['date_received'] if pd.notna(row['date_received']) else None,
                    description,
                    row['requested_pct'] if pd.notna(row.get('requested_pct')) else None,
                    row['final_pct'] if pd.notna(row.get('final_pct')) else None,
                    row['requested_dollars'] if pd.notna(row.get('requested_dollars')) else None,
                    row['final_dollars'] if pd.notna(row.get('final_dollars')) else None,
                    int(row['policyholders']) if pd.notna(row.get('policyholders')) else None,
                    row['effective_date_new'],
                    row['effective_date_renewal'],
                    row['filing_status'] if pd.notna(row.get('filing_status')) else None,
                    product_line,
                    filename,
                ))
                rows_inserted += 1

                if classifications_available and filing_pk_column and classification_fk_column:
                    classification = analyze_filing_impact(
                        {
                            "filing_type": row.get("filing_type") if pd.notna(row.get("filing_type")) else None,
                            "filing_provision": row.get("filing_provision") if pd.notna(row.get("filing_provision")) else None,
                            "description": description,
                            "requested_change_pct": row.get("requested_pct") if pd.notna(row.get("requested_pct")) else None,
                            "final_change_pct": row.get("final_pct") if pd.notna(row.get("final_pct")) else None,
                            "effective_date_new": row.get("effective_date_new"),
                            "effective_date_renewal": row.get("effective_date_renewal"),
                            "filing_status": row.get("filing_status") if pd.notna(row.get("filing_status")) else None,
                        }
                    )

                    if upsert_filing_classification(
                        cursor,
                        filing_pk_column,
                        classification_fk_column,
                        filing_number,
                        row["company_name"],
                        classification,
                    ):
                        classification_count += 1
            except Exception as e:
                print(f"  Error inserting row: {e}")
                continue
        
        conn.commit()
        print(f"  Inserted/updated {rows_inserted} filings")
        
        # Log ingestion
        cursor.execute("""
            INSERT INTO silver.ingestion_log (source_file, rows_processed, rows_inserted, started_at, completed_at)
            VALUES (%s, %s, %s, NOW(), NOW())
        """, (filename, len(df), rows_inserted))
        conn.commit()
        
        total_inserted += rows_inserted
    
    # Update carrier filing counts
    try:
        cursor.execute("""
            UPDATE silver.stg_carriers c
            SET filing_count = (
                SELECT COUNT(*) FROM silver.stg_filings f WHERE f.carrier_id = c.carrier_id
            )
        """)
    except Exception as e:
        print(f"  Warning: Could not update filing counts: {e}")
    conn.commit()
    
    cursor.close()
    conn.close()
    
    print(f"Total rows inserted: {total_inserted}")
    if classifications_available:
        print(f"Classifications upserted: {classification_count}")
    context["ti"].xcom_push(key="total_inserted", value=total_inserted)
    
    return total_inserted


def print_summary(**context):
    """Print summary of silver layer."""
    hook = PostgresHook(postgres_conn_id="lahi_postgres")
    
    # Get counts
    carriers = hook.get_first("SELECT COUNT(*) FROM silver.stg_carriers")[0]
    filings = hook.get_first("SELECT COUNT(*) FROM silver.stg_filings")[0]
    
    # Count by product line
    by_product = hook.get_records("""
        SELECT product_line, COUNT(*) 
        FROM silver.stg_filings 
        WHERE product_line IS NOT NULL
        GROUP BY product_line 
        ORDER BY COUNT(*) DESC
    """)
    
    print("=" * 50)
    print("SILVER LAYER SUMMARY")
    print("=" * 50)
    print(f"Carriers: {carriers:,}")
    print(f"Filings:  {filings:,}")
    print("\nBy Product Line:")
    for row in by_product:
        print(f"  {row[0]:20} {row[1]:,}")
    print("=" * 50)
    
    # Recent filings with rate changes
    recent = hook.get_records("""
        SELECT company_name, final_change_pct, policyholders_affected, filing_status
        FROM silver.stg_filings
        WHERE final_change_pct IS NOT NULL
        ORDER BY date_received DESC
        LIMIT 5
    """)
    
    if recent:
        print("\nRecent rate changes:")
        for row in recent:
            pct = float(row[1]) if row[1] else 0
            print(f"  {row[0][:30]:30} | {pct:+6.1f}% | {row[2] or 'N/A':>8} | {row[3]}")


def should_trigger_gold(**context):
    """Only trigger gold if silver loaded at least one new filing row."""
    total_inserted = context["ti"].xcom_pull(task_ids="load_to_silver", key="total_inserted") or 0
    should_run = total_inserted > 0
    print(f"Trigger gold metrics: {should_run} (rows inserted: {total_inserted})")
    return should_run


with DAG(
    dag_id="lahi_bronze_to_silver",
    default_args=default_args,
    description="Poll landing CSV data into silver layer tables",
    schedule_interval="*/15 * * * *",  # Poll landing zone for manually dropped files
    start_date=datetime(2024, 1, 1),
    catchup=False,
    tags=["lahi", "etl", "silver"],
) as dag:
    
    dag.doc_md = """
    ## Bronze to Silver Pipeline
    
    Loads cleaned CSV data from landing zone into PostgreSQL silver layer.
    Prioritizes delta files for incremental processing.
    This DAG now polls the landing directory directly so manually dropped files
    continue flowing without a separate ingest DAG.
    
    **Tables:**
    - `silver.stg_carriers` - Unique insurance companies
    - `silver.stg_filings` - All rate filings with product_line
    - `silver.ingestion_log` - Track processed files
    """
    
    find_files = PythonOperator(
        task_id="find_unprocessed_files",
        python_callable=find_unprocessed_files,
        provide_context=True,
    )
    
    load_silver = PythonOperator(
        task_id="load_to_silver",
        python_callable=load_to_silver,
        provide_context=True,
    )
    
    summary = PythonOperator(
        task_id="print_summary",
        python_callable=print_summary,
        provide_context=True,
    )

    gate_gold = ShortCircuitOperator(
        task_id="gate_gold_trigger",
        python_callable=should_trigger_gold,
        provide_context=True,
    )

    trigger_gold = TriggerDagRunOperator(
        task_id="trigger_gold_metrics",
        trigger_dag_id="lahi_compute_gold_metrics",
        wait_for_completion=False,
    )
    
    find_files >> load_silver >> summary >> gate_gold >> trigger_gold
