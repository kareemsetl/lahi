"""
dag_compute_gold_metrics.py

Computes derived metrics for the gold layer:
- Cumulative rate stacking per carrier AND product line
- Statewide summary statistics

Uses the formula: ∏(1 + rᵢ) - 1 for cumulative stacking

IMPORTANT: Rate changes are now computed per product line to avoid
incorrectly compounding unrelated policy types (e.g., Homeowners vs Mobile).
"""

from datetime import datetime, timedelta
from airflow import DAG
from airflow.operators.python import PythonOperator
from airflow.providers.postgres.hooks.postgres import PostgresHook


default_args = {
    "owner": "lahi",
    "depends_on_past": False,
    "email_on_failure": False,
    "email_on_retry": False,
    "retries": 1,
    "retry_delay": timedelta(minutes=2),
}


APPROVED_OR_UNSPECIFIED_STATUS_SQL = """
(
    filing_status LIKE 'Approved%%'
    OR filing_status IS NULL
    OR filing_status = ''
    OR filing_status = 'NaN'
)
"""


def compute_carrier_product_cumulative(**context):
    """
    Compute cumulative rate changes per carrier AND product line.
    Formula: ∏(1 + rᵢ) - 1 where rᵢ is rate change as decimal
    
    This ensures we don't incorrectly compound MobileHomeowners rates
    with standard Homeowners rates, etc.
    """
    hook = PostgresHook(postgres_conn_id="lahi_postgres")
    conn = hook.get_conn()
    cursor = conn.cursor()
    
    print("Computing carrier+product cumulative metrics...")
    
    # Get all carrier+product combinations with filings
    cursor.execute(f"""
        SELECT DISTINCT c.carrier_id, c.name, f.product_line
        FROM silver.stg_carriers c
        JOIN silver.stg_filings f ON c.carrier_id = f.carrier_id
        WHERE f.final_change_pct IS NOT NULL
          AND f.product_line IS NOT NULL
          AND {APPROVED_OR_UNSPECIFIED_STATUS_SQL}
    """)
    combinations = cursor.fetchall()
    print(f"Processing {len(combinations)} carrier+product combinations...")
    
    computed = 0
    for carrier_id, company_name, product_line in combinations:
        try:
            cid = str(carrier_id)
            
            # Compute cumulative since 2020
            cursor.execute(f"""
                SELECT 
                    COALESCE((EXP(SUM(LN(1 + COALESCE(final_change_pct, 0) / 100.0))) - 1) * 100, 0)
                FROM silver.stg_filings
                WHERE carrier_id = %s::uuid
                  AND product_line = %s
                  AND final_change_pct IS NOT NULL
                  AND date_received >= '2020-01-01'
                  AND {APPROVED_OR_UNSPECIFIED_STATUS_SQL}
            """, (cid, product_line))
            result = cursor.fetchone()
            cum_2020 = float(result[0]) if result and result[0] is not None else 0.0
        
            # Compute cumulative 12 months
            cursor.execute(f"""
                SELECT 
                    COALESCE((EXP(SUM(LN(1 + COALESCE(final_change_pct, 0) / 100.0))) - 1) * 100, 0)
                FROM silver.stg_filings
                WHERE carrier_id = %s::uuid
                  AND product_line = %s
                  AND final_change_pct IS NOT NULL
                  AND date_received >= NOW() - INTERVAL '12 months'
                  AND {APPROVED_OR_UNSPECIFIED_STATUS_SQL}
            """, (cid, product_line))
            result = cursor.fetchone()
            cum_12mo = float(result[0]) if result and result[0] is not None else 0.0
            
            # Compute cumulative 24 months
            cursor.execute(f"""
                SELECT 
                    COALESCE((EXP(SUM(LN(1 + COALESCE(final_change_pct, 0) / 100.0))) - 1) * 100, 0)
                FROM silver.stg_filings
                WHERE carrier_id = %s::uuid
                  AND product_line = %s
                  AND final_change_pct IS NOT NULL
                  AND date_received >= NOW() - INTERVAL '24 months'
                  AND {APPROVED_OR_UNSPECIFIED_STATUS_SQL}
            """, (cid, product_line))
            result = cursor.fetchone()
            cum_24mo = float(result[0]) if result and result[0] is not None else 0.0
            
            # Get filing counts for this carrier+product
            cursor.execute(f"""
                SELECT 
                    COUNT(*) as total,
                    COUNT(*) FILTER (WHERE date_received >= NOW() - INTERVAL '12 months') as cnt_12mo,
                    COUNT(*) FILTER (WHERE date_received >= NOW() - INTERVAL '24 months') as cnt_24mo,
                    MAX(date_received)::date as last_filing,
                    (SELECT final_change_pct FROM silver.stg_filings 
                     WHERE carrier_id = %s::uuid AND product_line = %s AND final_change_pct IS NOT NULL 
                       AND {APPROVED_OR_UNSPECIFIED_STATUS_SQL}
                     ORDER BY date_received DESC LIMIT 1) as last_pct
                FROM silver.stg_filings
                WHERE carrier_id = %s::uuid
                  AND product_line = %s
                  AND final_change_pct IS NOT NULL
                  AND {APPROVED_OR_UNSPECIFIED_STATUS_SQL}
            """, (cid, product_line, cid, product_line))
            stats = cursor.fetchone()
            
            # Upsert into new carrier+product metrics table
            cursor.execute("""
                INSERT INTO gold.carrier_product_cumulative_metrics (
                    carrier_id, company_name, product_line, as_of_date,
                    cumulative_since_2020_pct, cumulative_12mo_pct, cumulative_24mo_pct,
                    filing_count_total, filing_count_12mo, filing_count_24mo,
                    last_filing_date, last_change_pct
                ) VALUES (%s::uuid, %s, %s, CURRENT_DATE, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (carrier_id, product_line, as_of_date) DO UPDATE SET
                    cumulative_since_2020_pct = EXCLUDED.cumulative_since_2020_pct,
                    cumulative_12mo_pct = EXCLUDED.cumulative_12mo_pct,
                    cumulative_24mo_pct = EXCLUDED.cumulative_24mo_pct,
                    filing_count_total = EXCLUDED.filing_count_total,
                    filing_count_12mo = EXCLUDED.filing_count_12mo,
                    filing_count_24mo = EXCLUDED.filing_count_24mo,
                    last_filing_date = EXCLUDED.last_filing_date,
                    last_change_pct = EXCLUDED.last_change_pct,
                    computed_at = NOW()
            """, (
                cid, company_name, product_line,
                round(cum_2020, 3), round(cum_12mo, 3), round(cum_24mo, 3),
                stats[0], stats[1], stats[2], stats[3], stats[4]
            ))
            computed += 1
        except Exception as e:
            print(f"Error processing {company_name} / {product_line}: {e}")
            continue
    
    conn.commit()
    
    # Also update the legacy carrier_cumulative_metrics table 
    # but now using ONLY Homeowners product line (most relevant for typical homeowners)
    print("\nUpdating legacy carrier_cumulative_metrics (Homeowners only)...")
    cursor.execute("""
        INSERT INTO gold.carrier_cumulative_metrics (
            carrier_id, company_name, as_of_date,
            cumulative_since_2020_pct, cumulative_12mo_pct, cumulative_24mo_pct,
            filing_count_total, filing_count_12mo, filing_count_24mo,
            last_filing_date, last_change_pct
        )
        SELECT 
            carrier_id, company_name, as_of_date,
            cumulative_since_2020_pct, cumulative_12mo_pct, cumulative_24mo_pct,
            filing_count_total, filing_count_12mo, filing_count_24mo,
            last_filing_date, last_change_pct
        FROM gold.carrier_product_cumulative_metrics
        WHERE product_line = 'Homeowners'
          AND as_of_date = CURRENT_DATE
        ON CONFLICT (carrier_id, as_of_date) DO UPDATE SET
            cumulative_since_2020_pct = EXCLUDED.cumulative_since_2020_pct,
            cumulative_12mo_pct = EXCLUDED.cumulative_12mo_pct,
            cumulative_24mo_pct = EXCLUDED.cumulative_24mo_pct,
            filing_count_total = EXCLUDED.filing_count_total,
            filing_count_12mo = EXCLUDED.filing_count_12mo,
            filing_count_24mo = EXCLUDED.filing_count_24mo,
            last_filing_date = EXCLUDED.last_filing_date,
            last_change_pct = EXCLUDED.last_change_pct,
            computed_at = NOW()
    """)
    
    conn.commit()
    cursor.close()
    conn.close()
    
    print(f"Computed metrics for {computed} carrier+product combinations")
    return computed


def compute_statewide_summary(**context):
    """Compute statewide aggregate metrics (Homeowners product line only)."""
    hook = PostgresHook(postgres_conn_id="lahi_postgres")
    
    # Insert/update statewide summary for Homeowners
    hook.run(f"""
        INSERT INTO gold.statewide_summary (
            state, as_of_date,
            total_carriers, active_carriers_12mo,
            total_filings, filings_12mo,
            avg_change_12mo_pct, increases_12mo, decreases_12mo
        )
        SELECT 
            'LA',
            CURRENT_DATE,
            (SELECT COUNT(DISTINCT carrier_id) FROM silver.stg_filings 
             WHERE product_line = 'Homeowners'),
            (SELECT COUNT(DISTINCT carrier_id) FROM silver.stg_filings 
             WHERE date_received >= NOW() - INTERVAL '12 months'
               AND product_line = 'Homeowners'),
            (SELECT COUNT(*) FROM silver.stg_filings 
             WHERE product_line = 'Homeowners'),
            (SELECT COUNT(*) FROM silver.stg_filings 
             WHERE date_received >= NOW() - INTERVAL '12 months' 
               AND product_line = 'Homeowners'),
            (SELECT ROUND(AVG(final_change_pct)::numeric, 2) FROM silver.stg_filings 
             WHERE date_received >= NOW() - INTERVAL '12 months' 
               AND final_change_pct IS NOT NULL
               AND {APPROVED_OR_UNSPECIFIED_STATUS_SQL}
               AND product_line = 'Homeowners'),
            (SELECT COUNT(*) FROM silver.stg_filings 
             WHERE date_received >= NOW() - INTERVAL '12 months' 
               AND final_change_pct > 0
               AND {APPROVED_OR_UNSPECIFIED_STATUS_SQL}
               AND product_line = 'Homeowners'),
            (SELECT COUNT(*) FROM silver.stg_filings 
             WHERE date_received >= NOW() - INTERVAL '12 months' 
               AND final_change_pct < 0
               AND {APPROVED_OR_UNSPECIFIED_STATUS_SQL}
               AND product_line = 'Homeowners')
        ON CONFLICT (state, as_of_date) DO UPDATE SET
            total_carriers = EXCLUDED.total_carriers,
            active_carriers_12mo = EXCLUDED.active_carriers_12mo,
            total_filings = EXCLUDED.total_filings,
            filings_12mo = EXCLUDED.filings_12mo,
            avg_change_12mo_pct = EXCLUDED.avg_change_12mo_pct,
            increases_12mo = EXCLUDED.increases_12mo,
            decreases_12mo = EXCLUDED.decreases_12mo,
            computed_at = NOW()
    """)
    
    print("Statewide summary updated (Homeowners product line)")


def refresh_gold_views(**context):
    """Refresh gold materialized views used by the app."""
    hook = PostgresHook(postgres_conn_id="lahi_postgres")
    views = (
        "gold.classification_summary",
        "gold.monthly_market_trend",
        "gold.carrier_monthly_history",
    )

    refreshed = 0
    for view_name in views:
        exists = hook.get_first("SELECT to_regclass(%s)", parameters=(view_name,))
        if not exists or exists[0] is None:
            print(f"Skipping missing materialized view: {view_name}")
            continue

        hook.run(f"REFRESH MATERIALIZED VIEW {view_name}")
        refreshed += 1

    print(f"Refreshed {refreshed} gold materialized views")


def print_top_movers(**context):
    """Print carriers with biggest cumulative changes BY PRODUCT LINE."""
    hook = PostgresHook(postgres_conn_id="lahi_postgres")
    
    print("\n" + "=" * 70)
    print("TOP MOVERS - Cumulative Rate Changes Since 2020 (by Product Line)")
    print("=" * 70)
    
    # Homeowners - most relevant for typical homeowners
    print("\n📈 HOMEOWNERS PROGRAM - Largest Increases:")
    homeowners = hook.get_records("""
        SELECT company_name, cumulative_since_2020_pct, filing_count_total
        FROM gold.carrier_product_cumulative_metrics
        WHERE as_of_date = CURRENT_DATE
          AND product_line = 'Homeowners'
          AND cumulative_since_2020_pct > 0
        ORDER BY cumulative_since_2020_pct DESC
        LIMIT 10
    """)
    for row in homeowners:
        print(f"  {row[0][:40]:40} | +{row[1]:6.1f}% | {row[2]} filings")
    
    # Mobile Homeowners
    print("\n🏠 MOBILE HOMEOWNERS - Largest Increases:")
    mobile = hook.get_records("""
        SELECT company_name, cumulative_since_2020_pct, filing_count_total
        FROM gold.carrier_product_cumulative_metrics
        WHERE as_of_date = CURRENT_DATE
          AND product_line = 'Mobile Homeowners'
          AND cumulative_since_2020_pct > 0
        ORDER BY cumulative_since_2020_pct DESC
        LIMIT 5
    """)
    for row in mobile:
        print(f"  {row[0][:40]:40} | +{row[1]:6.1f}% | {row[2]} filings")
    
    # Dwelling (rentals/landlords)
    print("\n🏘️ DWELLING (Rental/Landlord) - Largest Increases:")
    dwelling = hook.get_records("""
        SELECT company_name, cumulative_since_2020_pct, filing_count_total
        FROM gold.carrier_product_cumulative_metrics
        WHERE as_of_date = CURRENT_DATE
          AND product_line = 'Dwelling'
          AND cumulative_since_2020_pct > 0
        ORDER BY cumulative_since_2020_pct DESC
        LIMIT 5
    """)
    for row in dwelling:
        print(f"  {row[0][:40]:40} | +{row[1]:6.1f}% | {row[2]} filings")
    
    # Decreases (good news!)
    decreases = hook.get_records("""
        SELECT company_name, product_line, cumulative_since_2020_pct, filing_count_total
        FROM gold.carrier_product_cumulative_metrics
        WHERE as_of_date = CURRENT_DATE
          AND cumulative_since_2020_pct < 0
        ORDER BY cumulative_since_2020_pct ASC
        LIMIT 5
    """)
    
    if decreases:
        print("\n📉 DECREASES (all product lines):")
        for row in decreases:
            print(f"  {row[0][:35]:35} | {row[1]:15} | {row[2]:6.1f}% | {row[3]} filings")
    
    # Statewide summary
    summary = hook.get_first("""
        SELECT total_carriers, filings_12mo, avg_change_12mo_pct, increases_12mo, decreases_12mo
        FROM gold.statewide_summary
        WHERE as_of_date = CURRENT_DATE
    """)
    
    if summary:
        avg_change = float(summary[2]) if summary[2] is not None else 0.0
        print("\n" + "=" * 70)
        print("STATEWIDE SUMMARY - Homeowners (12 months)")
        print("=" * 70)
        print(f"  Carriers with filings: {summary[0]}")
        print(f"  Filings (12mo):        {summary[1]}")
        print(f"  Avg change:            {avg_change:+.1f}%")
        print(f"  Increases:             {summary[3]}")
        print(f"  Decreases:             {summary[4]}")


with DAG(
    dag_id="lahi_compute_gold_metrics",
    default_args=default_args,
    description="Compute cumulative stacking and gold layer metrics (per product line)",
    schedule_interval=None,  # Triggered after silver ingest finishes
    start_date=datetime(2024, 1, 1),
    catchup=False,
    tags=["lahi", "gold", "metrics"],
) as dag:
    
    dag.doc_md = """
    ## Gold Layer Metrics (v2 - Product Line Aware)
    
    Computes derived metrics using cumulative stacking formula,
    **now segmented by product line** to avoid incorrectly compounding
    unrelated policy types.
    
    **Formula:** `∏(1 + rᵢ) - 1`
    
    **Product Lines:**
    - Homeowners - Standard HO-3 (most common)
    - Dwelling - Rental/landlord policies
    - Mobile Homeowners - Manufactured homes
    - Condo - HO-6 condo policies
    - Renters - HO-4 tenant policies
    - Home Choice - Premium/custom products
    - Other - Miscellaneous filings
    
    **Example:**
    - Filing 1: +10% (Homeowners)
    - Filing 2: +5% (Homeowners)
    - Filing 3: +30% (Mobile) ← NOT compounded with above!
    - Homeowners cumulative: (1.10 × 1.05) - 1 = 15.5%
    - Mobile cumulative: 30%
    """
    
    compute_carrier = PythonOperator(
        task_id="compute_carrier_cumulative",
        python_callable=compute_carrier_product_cumulative,
        provide_context=True,
    )
    
    compute_state = PythonOperator(
        task_id="compute_statewide_summary",
        python_callable=compute_statewide_summary,
        provide_context=True,
    )

    refresh_views = PythonOperator(
        task_id="refresh_gold_views",
        python_callable=refresh_gold_views,
        provide_context=True,
    )
    
    top_movers = PythonOperator(
        task_id="print_top_movers",
        python_callable=print_top_movers,
        provide_context=True,
    )
    
    compute_carrier >> compute_state >> refresh_views >> top_movers
