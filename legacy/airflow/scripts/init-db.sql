-- Create the LAHI target database
CREATE DATABASE lahi_db;

-- Connect to lahi_db and create schemas
\c lahi_db;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Bronze: raw ingested data
CREATE SCHEMA IF NOT EXISTS bronze;

-- Silver: cleaned/normalized data
CREATE SCHEMA IF NOT EXISTS silver;

-- Gold: aggregated/derived metrics
CREATE SCHEMA IF NOT EXISTS gold;


-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE lahi_db TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA bronze TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA silver TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA gold TO airflow;

-- ============================================
-- BRONZE LAYER: Raw ingestion tracking
-- ============================================

CREATE TABLE IF NOT EXISTS bronze.raw_ingestion_log (
    id SERIAL PRIMARY KEY,
    source VARCHAR(100) NOT NULL,
    state VARCHAR(2) DEFAULT 'LA',
    file_path TEXT,
    source_hash VARCHAR(64),
    row_count INTEGER,
    pulled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMP,
    status VARCHAR(50) DEFAULT 'pending'
);

-- ============================================
-- SILVER LAYER: Normalized tables
-- ============================================

-- Carriers table
CREATE TABLE IF NOT EXISTS silver.stg_carriers (
    carrier_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    naic_code TEXT,
    first_seen_at TIMESTAMP,
    last_seen_at TIMESTAMP,
    filing_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Main filings table
CREATE TABLE IF NOT EXISTS silver.stg_filings (
    id SERIAL PRIMARY KEY,
    filing_number TEXT NOT NULL,
    serff_tracking_number TEXT,
    carrier_id UUID REFERENCES silver.stg_carriers(carrier_id),
    company_name TEXT,
    company_reference TEXT,
    state TEXT,
    line_of_business TEXT,
    filing_type TEXT,
    filing_provision TEXT,
    description TEXT,
    date_received DATE,
    action_date DATE,
    effective_date_new DATE,
    effective_date_renewal DATE,
    requested_change_pct NUMERIC(8,3),
    final_change_pct NUMERIC(8,3),
    requested_impact_dollars NUMERIC(14,2),
    final_impact_dollars NUMERIC(14,2),
    policyholders_affected INTEGER,
    filing_status TEXT,
    source_file TEXT,
    source_url TEXT,
    source_hash TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    product_line TEXT,
    UNIQUE(filing_number, company_name)
);

CREATE INDEX IF NOT EXISTS idx_filings_carrier ON silver.stg_filings(carrier_id);
CREATE INDEX IF NOT EXISTS idx_filings_company_name ON silver.stg_filings(company_name);
CREATE INDEX IF NOT EXISTS idx_filings_date_received ON silver.stg_filings(date_received);
CREATE INDEX IF NOT EXISTS idx_filings_status ON silver.stg_filings(filing_status);
CREATE INDEX IF NOT EXISTS idx_filings_product_line ON silver.stg_filings(product_line);

CREATE TABLE IF NOT EXISTS silver.ingestion_log (
    log_id SERIAL PRIMARY KEY,
    source_file TEXT NOT NULL,
    rows_processed INTEGER,
    rows_inserted INTEGER,
    rows_updated INTEGER,
    started_at TIMESTAMP,
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS silver.filing_classifications (
    id SERIAL PRIMARY KEY,
    filing_id INTEGER NOT NULL REFERENCES silver.stg_filings(id),
    classification_type TEXT NOT NULL,
    confidence_score NUMERIC(4, 3),
    classifier_version TEXT,
    manually_reviewed BOOLEAN DEFAULT FALSE,
    reviewed_by TEXT,
    reviewed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(filing_id)
);

CREATE INDEX IF NOT EXISTS idx_filing_classifications_filing ON silver.filing_classifications(filing_id);
CREATE INDEX IF NOT EXISTS idx_filing_classifications_type ON silver.filing_classifications(classification_type);

-- Optional statewide rate impacts table
CREATE TABLE IF NOT EXISTS silver.stg_rate_impacts_statewide (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filing_id INTEGER REFERENCES silver.stg_filings(id),
    carrier_id UUID REFERENCES silver.stg_carriers(carrier_id),
    state TEXT,
    effective_date DATE,
    requested_change_pct NUMERIC(8,3),
    final_change_pct NUMERIC(8,3),
    source_confidence TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- GOLD LAYER: Derived metrics and materialized views
-- ============================================

CREATE TABLE IF NOT EXISTS gold.carrier_cumulative_metrics (
    id SERIAL PRIMARY KEY,
    carrier_id UUID NOT NULL REFERENCES silver.stg_carriers(carrier_id),
    company_name TEXT NOT NULL,
    as_of_date DATE NOT NULL DEFAULT CURRENT_DATE,
    cumulative_since_2020_pct NUMERIC(8,3),
    cumulative_12mo_pct NUMERIC(8,3),
    cumulative_24mo_pct NUMERIC(8,3),
    filing_count_total INTEGER,
    filing_count_12mo INTEGER,
    filing_count_24mo INTEGER,
    last_filing_date DATE,
    last_change_pct NUMERIC(8,3),
    computed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(carrier_id, as_of_date)
);

CREATE INDEX IF NOT EXISTS idx_gold_carrier_metrics_date ON gold.carrier_cumulative_metrics(as_of_date);
CREATE INDEX IF NOT EXISTS idx_gold_carrier_metrics_carrier ON gold.carrier_cumulative_metrics(carrier_id);

CREATE TABLE IF NOT EXISTS gold.statewide_summary (
    id SERIAL PRIMARY KEY,
    state TEXT NOT NULL DEFAULT 'LA',
    as_of_date DATE NOT NULL DEFAULT CURRENT_DATE,
    total_carriers INTEGER,
    active_carriers_12mo INTEGER,
    total_filings INTEGER,
    filings_12mo INTEGER,
    avg_change_12mo_pct NUMERIC(8,3),
    increases_12mo INTEGER,
    decreases_12mo INTEGER,
    computed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(state, as_of_date)
);

CREATE TABLE IF NOT EXISTS gold.carrier_product_cumulative_metrics (
    id SERIAL PRIMARY KEY,
    carrier_id UUID NOT NULL REFERENCES silver.stg_carriers(carrier_id),
    company_name TEXT NOT NULL,
    product_line TEXT NOT NULL,
    as_of_date DATE NOT NULL DEFAULT CURRENT_DATE,
    cumulative_since_2020_pct NUMERIC(8,3),
    cumulative_12mo_pct NUMERIC(8,3),
    cumulative_24mo_pct NUMERIC(8,3),
    filing_count_total INTEGER,
    filing_count_12mo INTEGER,
    filing_count_24mo INTEGER,
    last_filing_date DATE,
    last_change_pct NUMERIC(8,3),
    computed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(carrier_id, product_line, as_of_date)
);

CREATE INDEX IF NOT EXISTS idx_gold_product_metrics_date ON gold.carrier_product_cumulative_metrics(as_of_date);
CREATE INDEX IF NOT EXISTS idx_gold_product_metrics_carrier ON gold.carrier_product_cumulative_metrics(carrier_id);
CREATE INDEX IF NOT EXISTS idx_gold_product_metrics_product ON gold.carrier_product_cumulative_metrics(product_line);

CREATE MATERIALIZED VIEW IF NOT EXISTS gold.classification_summary AS
WITH filing_stats AS (
    SELECT
        fc.classification_type,
        COUNT(*) AS filing_count,
        COUNT(*) FILTER (WHERE f.date_received >= CURRENT_DATE - INTERVAL '1 year') AS filing_count_12mo,
        AVG(fc.confidence_score) AS avg_confidence,
        COUNT(*) FILTER (WHERE fc.manually_reviewed) AS reviewed_count,
        AVG(f.final_change_pct) FILTER (WHERE f.final_change_pct IS NOT NULL) AS avg_change_pct
    FROM silver.filing_classifications fc
    JOIN silver.stg_filings f ON fc.filing_id = f.id
    GROUP BY fc.classification_type
), total AS (
    SELECT COUNT(*) AS total_count FROM silver.filing_classifications
)
SELECT
    fs.classification_type,
    'LA'::TEXT AS state,
    CURRENT_DATE AS as_of_date,
    fs.filing_count,
    fs.filing_count_12mo,
    ROUND(fs.avg_confidence, 2) AS avg_confidence,
    fs.reviewed_count,
    ROUND(fs.avg_change_pct, 2) AS avg_approved_change_pct,
    ROUND(100.0 * fs.filing_count / NULLIF(t.total_count, 0), 1) AS pct_of_total
FROM filing_stats fs
CROSS JOIN total t
ORDER BY fs.filing_count DESC;

CREATE MATERIALIZED VIEW IF NOT EXISTS gold.monthly_market_trend AS
SELECT
    DATE_TRUNC('month', date_received)::DATE AS month,
    'LA'::TEXT AS state,
    ROUND(AVG(final_change_pct), 2) AS avg_approved_change_pct,
    COUNT(*) AS filing_count,
    COUNT(DISTINCT company_name) AS carrier_count,
    COUNT(*) FILTER (WHERE final_change_pct > 0) AS increase_count,
    COUNT(*) FILTER (WHERE final_change_pct < 0) AS decrease_count,
    COUNT(*) FILTER (WHERE final_change_pct = 0) AS flat_count,
    COUNT(*) FILTER (WHERE final_change_pct IS NULL) AS unknown_count,
    ROUND(100.0 * COUNT(*) FILTER (WHERE final_change_pct > 0) /
          NULLIF(COUNT(*) FILTER (WHERE final_change_pct IS NOT NULL), 0), 1) AS pct_increasing
FROM silver.stg_filings
WHERE date_received IS NOT NULL
GROUP BY DATE_TRUNC('month', date_received)
ORDER BY month;

CREATE MATERIALIZED VIEW IF NOT EXISTS gold.carrier_monthly_history AS
WITH monthly_changes AS (
    SELECT
        company_name,
        DATE_TRUNC('month', date_received)::DATE AS month,
        COUNT(*) AS filing_count,
        AVG(final_change_pct) FILTER (WHERE final_change_pct IS NOT NULL) AS avg_change_pct
    FROM silver.stg_filings
    WHERE date_received >= '2020-01-01' AND date_received IS NOT NULL
    GROUP BY company_name, DATE_TRUNC('month', date_received)
)
SELECT
    company_name,
    month,
    filing_count,
    ROUND(avg_change_pct, 2) AS avg_change_pct,
    ROUND(SUM(COALESCE(avg_change_pct, 0)) OVER (
        PARTITION BY company_name
        ORDER BY month
        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ), 2) AS cumulative_pct,
    'LA'::TEXT AS state
FROM monthly_changes
ORDER BY company_name, month;

CREATE UNIQUE INDEX IF NOT EXISTS idx_classification_summary_type ON gold.classification_summary(classification_type);
CREATE UNIQUE INDEX IF NOT EXISTS idx_monthly_market_trend_month ON gold.monthly_market_trend(month);
CREATE INDEX IF NOT EXISTS idx_carrier_monthly_history_company ON gold.carrier_monthly_history(company_name);
CREATE INDEX IF NOT EXISTS idx_carrier_monthly_history_month ON gold.carrier_monthly_history(month);
