"""
dag_ldi_ingest_la.py

Automated INCREMENTAL ingestion from LDI Consumer Rate Filing Search portal.
Source: https://pcconsumerratefilingsearch.ldi.la.gov/

v2 Changes:
- Checks for new data before downloading
- Only ingests rows newer than our latest date_received
- Creates delta files for efficient incremental loads
"""

from datetime import datetime, timedelta
from airflow import DAG
from airflow.operators.python import PythonOperator, ShortCircuitOperator
from airflow.operators.trigger_dagrun import TriggerDagRunOperator
from airflow.providers.postgres.hooks.postgres import PostgresHook
import hashlib
import os
import re
import sys
import time


default_args = {
    "owner": "lahi",
    "depends_on_past": False,
    "email_on_failure": False,
    "email_on_retry": False,
    "retries": 2,
    "retry_delay": timedelta(minutes=5),
}


def get_latest_filing_date(**context):
    """
    Get the most recent date_received from our database.
    This is our high-water mark for incremental loads.
    """
    try:
        hook = PostgresHook(postgres_conn_id="lahi_postgres")
        result = hook.get_first("""
            SELECT MAX(date_received)::date 
            FROM silver.stg_filings
        """)
        latest_date = result[0] if result and result[0] else None
        
        if latest_date:
            print(f"📅 Latest filing in DB: {latest_date}")
        else:
            print("📅 No existing filings - will do full load")
        
        context["ti"].xcom_push(key="latest_date", value=str(latest_date) if latest_date else None)
        return latest_date
    except Exception as e:
        print(f"⚠️ Could not get latest date: {e}")
        context["ti"].xcom_push(key="latest_date", value=None)
        return None


def scrape_ldi_filings(**context):
    """
    Scrape LDI portal and extract only NEW filings.
    Uses cloudscraper to bypass Cloudflare protection.
    Returns row count of new data (0 if no new data).
    """
    import cloudscraper
    import pandas as pd
    import io
    
    ds = context["ds"]
    ti = context["ti"]
    landing_path = os.environ.get("STORAGE_PATH", "/opt/airflow/data/landing")
    os.makedirs(landing_path, exist_ok=True)
    
    latest_date_str = ti.xcom_pull(task_ids="get_latest_filing_date", key="latest_date")
    latest_date = pd.to_datetime(latest_date_str).date() if latest_date_str and latest_date_str != 'None' else None
    
    print("=" * 60)
    print("LDI INCREMENTAL INGEST")
    print("=" * 60)
    print(f"Run date: {ds}")
    print(f"High-water mark: {latest_date or 'None (full load)'}")
    
    # Create cloudscraper session with retry logic
    print("\n🌐 Connecting to LDI portal...")
    
    max_retries = 3
    resp = None
    last_error = None
    
    for attempt in range(max_retries):
        try:
            scraper = cloudscraper.create_scraper(
                browser={
                    'browser': 'chrome',
                    'platform': 'darwin',
                    'desktop': True
                },
                delay=10  # Wait for JS challenges
            )
            
            # Add realistic headers
            scraper.headers.update({
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.9',
                'Accept-Encoding': 'gzip, deflate, br',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1',
            })
            
            # First visit the main page to get cookies and CSRF token
            main_url = "https://pcconsumerratefilingsearch.ldi.la.gov/"
            print(f"   Attempt {attempt + 1}/{max_retries}: Getting session...")
            
            main_resp = scraper.get(main_url, timeout=60)
            if main_resp.status_code != 200:
                raise Exception(f"Main page returned {main_resp.status_code}")
            
            # Check if we got a Cloudflare challenge page
            if "challenge" in main_resp.text.lower() or "Just a moment" in main_resp.text:
                print(f"   ⚠️ Cloudflare challenge page received (len={len(main_resp.text)})")
                raise Exception("Cloudflare challenge page - need to retry")
            
            # Extract CSRF token from the page
            token_match = re.search(
                r'name="__RequestVerificationToken"[^>]*value="([^"]+)"',
                main_resp.text
            )
            csrf_token = token_match.group(1) if token_match else ''
            
            if csrf_token:
                print(f"   ✅ Got CSRF token ({len(csrf_token)} chars)")
            else:
                print(f"   ⚠️ No CSRF token in page (len={len(main_resp.text)}) - will retry")
                raise Exception("No CSRF token found in page")
            
            time.sleep(2)  # Brief pause
            
            # Request the export - use correct field names from the form
            export_url = "https://pcconsumerratefilingsearch.ldi.la.gov/Home/ExportToExcel"
            print("📥 Downloading export...")
            
            # POST request with CSRF token and correct field names
            resp = scraper.post(
                export_url,
                data={
                    '__RequestVerificationToken': csrf_token,
                    'SearchedCompanyName': '',
                    'SearchedLineOfBusiness': '4 - Homeowners',
                    'SearchedEffectiveStart': '',
                    'SearchedEffectiveEnd': ''
                },
                timeout=120
            )
            
            if resp.status_code == 200 and len(resp.content) > 1000:
                print(f"   Downloaded {len(resp.content):,} bytes")
                break
            else:
                raise Exception(f"Export returned status {resp.status_code}, size {len(resp.content)}")
                
        except Exception as e:
            last_error = e
            print(f"   Attempt {attempt + 1} failed: {e}")
            if attempt < max_retries - 1:
                wait_time = 30 * (attempt + 1)  # Exponential backoff
                print(f"   Waiting {wait_time}s before retry...")
                time.sleep(wait_time)
    
    if resp is None or resp.status_code != 200:
        raise Exception(f"Export failed after {max_retries} attempts: {last_error}")
    
    # Save raw Excel (for audit/backup)
    xlsx_path = os.path.join(landing_path, f"ldi_homeowners_{ds}_full.xlsx")
    with open(xlsx_path, 'wb') as f:
        f.write(resp.content)
    
    # Parse Excel
    df = pd.read_excel(io.BytesIO(resp.content))
    print(f"   Total rows in export: {len(df):,}")
    
    # Parse the columns
    def parse_requested_final(val):
        if pd.isna(val):
            return None, None
        match = re.search(r'Requested:\s*([^\n]*)\s*Final:\s*(.*)', str(val), re.DOTALL)
        if match:
            req = match.group(1).strip().replace('N/A', '').replace('$', '').replace(',', '').strip()
            fin = match.group(2).strip().replace('N/A', '').replace('$', '').replace(',', '').strip()
            return req if req else None, fin if fin else None
        return None, None
    
    def parse_effective_dates(val):
        if pd.isna(val):
            return None, None
        match = re.search(r'New Business:\s*([^\n]*)\s*Renewal:\s*(.*)', str(val), re.DOTALL)
        if match:
            return match.group(1).strip(), match.group(2).strip()
        return None, None
    
    if 'Overall % Impact' in df.columns:
        df['requested_pct'], df['final_pct'] = zip(*df['Overall % Impact'].apply(parse_requested_final))
    
    if 'Overall $ Impact' in df.columns:
        df['requested_dollars'], df['final_dollars'] = zip(*df['Overall $ Impact'].apply(parse_requested_final))
    
    if 'Effective Dates' in df.columns:
        df['effective_date_new'], df['effective_date_renewal'] = zip(*df['Effective Dates'].apply(parse_effective_dates))
    
    column_map = {
        'Company Name': 'company_name',
        'Date Recieved': 'date_received',  # Note: LDI has typo
        'Date Received': 'date_received',
        'Description': 'description',
        '# Policy Holders': 'policyholders',
        'Filing Status': 'filing_status'
    }
    df = df.rename(columns=column_map)
    
    final_cols = ['company_name', 'date_received', 'description', 'requested_pct', 'final_pct',
                  'requested_dollars', 'final_dollars', 'policyholders', 'effective_date_new',
                  'effective_date_renewal', 'filing_status']
    final_cols = [c for c in final_cols if c in df.columns]
    df_clean = df[final_cols].copy()
    
    # Parse date_received for filtering
    df_clean['date_received'] = pd.to_datetime(df_clean['date_received'], errors='coerce')
    
    # Get the max date from the downloaded data
    max_portal_date = df_clean['date_received'].max()
    print(f"\n📊 Portal latest filing: {max_portal_date.date() if pd.notna(max_portal_date) else 'Unknown'}")
    
    # Filter to only NEW rows
    if latest_date:
        df_new = df_clean[df_clean['date_received'].dt.date > latest_date]
        print(f"   Filtering for dates > {latest_date}")
    else:
        df_new = df_clean
        print("   Full load - no filtering")
    
    new_count = len(df_new)
    print("\n" + "=" * 60)
    print(f"🆕 NEW ROWS TO INGEST: {new_count:,}")
    print("=" * 60)
    
    if new_count == 0:
        print("✅ No new data - skipping ingest")
        return 0
    
    # Add ingestion metadata
    df_new = df_new.copy()
    df_new['ingested_at'] = datetime.utcnow()
    df_new['source_file'] = f"ldi_homeowners_{ds}_delta.csv"
    df_new['filing_id'] = df_new.apply(
        lambda row: hashlib.md5(
            f"{row['company_name']}|{row['date_received']}|{row.get('description', '')}".encode()
        ).hexdigest()[:16], 
        axis=1
    )
    
    # Save delta file
    delta_path = os.path.join(landing_path, f"ldi_homeowners_{ds}_delta.csv")
    df_new.to_csv(delta_path, index=False)
    print(f"💾 Saved delta: {delta_path}")
    
    # Show preview
    print(f"\n📋 Preview of new filings:")
    for _, row in df_new.head(5).iterrows():
        print(f"   • {row['company_name'][:40]}: {row.get('requested_pct', 'N/A')}% on {row['date_received'].date() if pd.notna(row['date_received']) else 'N/A'}")
    
    ti.xcom_push(key="delta_path", value=delta_path)
    ti.xcom_push(key="new_count", value=new_count)
    
    return new_count


def check_has_new_data(**context):
    """ShortCircuit: Skip downstream if no new data."""
    ti = context["ti"]
    new_count = ti.xcom_pull(task_ids="scrape_ldi_filings", key="new_count")
    
    if new_count is None or new_count == 0:
        print("⏭️ No new data - skipping downstream tasks")
        return False
    
    print(f"✅ Found {new_count} new rows - continuing to bronze-to-silver")
    return True


def log_ingestion(**context):
    """Log ingestion metadata to the database."""
    ti = context["ti"]
    ds = context["ds"]
    new_count = ti.xcom_pull(task_ids="scrape_ldi_filings", key="new_count") or 0
    
    try:
        hook = PostgresHook(postgres_conn_id="lahi_postgres")
        hook.run("""
            INSERT INTO bronze.raw_ingestion_log (source, row_count, pulled_at, status)
            VALUES ('ldi_filings', %s, %s::date, 'success')
        """, parameters=(new_count, ds))
        print(f"📝 Logged ingestion: {new_count} rows on {ds}")
    except Exception as e:
        print(f"⚠️ Could not log ingestion: {e}")


with DAG(
    dag_id="dag_ldi_ingest_la",
    default_args=default_args,
    description="Incremental ingest from LDI Louisiana filing portal",
    schedule=None,  # DISABLED - Cloudflare blocking automated scraping
    start_date=datetime(2024, 1, 1),
    catchup=False,
    tags=["lahi", "ingest", "ldi", "disabled"],
    max_active_runs=1,
) as dag:
    
    t_get_latest = PythonOperator(
        task_id="get_latest_filing_date",
        python_callable=get_latest_filing_date,
        provide_context=True,
    )
    
    t_scrape = PythonOperator(
        task_id="scrape_ldi_filings",
        python_callable=scrape_ldi_filings,
        provide_context=True,
    )
    
    t_check_new = ShortCircuitOperator(
        task_id="check_has_new_data",
        python_callable=check_has_new_data,
        provide_context=True,
    )
    
    t_log = PythonOperator(
        task_id="log_ingestion",
        python_callable=log_ingestion,
        provide_context=True,
        trigger_rule="all_done",
    )
    
    t_trigger_bronze_to_silver = TriggerDagRunOperator(
        task_id="trigger_bronze_to_silver",
        trigger_dag_id="dag_bronze_to_silver",
        wait_for_completion=False,
    )
    
    t_get_latest >> t_scrape >> t_check_new >> t_trigger_bronze_to_silver >> t_log
