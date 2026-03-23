-- Raw layer (immutable) and Gold layer (derived metrics)

-------------------------------------------------
-- RAW LAYER - Never overwrite, append only
-------------------------------------------------
CREATE SCHEMA IF NOT EXISTS raw;

CREATE TABLE IF NOT EXISTS raw.filings (
    id SERIAL PRIMARY KEY,
    state TEXT DEFAULT 'LA',
    source_system TEXT DEFAULT 'ldi_consumer_portal',
    source_url TEXT DEFAULT 'https://pcconsumerratefilingsearch.ldi.la.gov/',
    source_hash TEXT NOT NULL,  -- MD5 of raw file
    pulled_at TIMESTAMP DEFAULT NOW(),
    raw_file_path TEXT,  -- Path to xlsx/csv
    row_count INTEGER,
    parse_status TEXT DEFAULT 'success',
    parse_error TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_raw_filings_hash ON raw.filings(source_hash);
CREATE INDEX IF NOT EXISTS idx_raw_filings_pulled ON raw.filings(pulled_at);

-------------------------------------------------
-- GOLD LAYER - Derived/computed metrics
-------------------------------------------------
CREATE SCHEMA IF NOT EXISTS gold;

-- Carrier cumulative metrics (the stacking formula)
CREATE TABLE IF NOT EXISTS gold.carrier_cumulative_metrics (
    id SERIAL PRIMARY KEY,
    carrier_id INTEGER REFERENCES silver.stg_carriers(carrier_id),
    company_name TEXT NOT NULL,
    state TEXT DEFAULT 'LA',
    as_of_date DATE DEFAULT CURRENT_DATE,
    
    -- Cumulative stacking: ∏(1 + rᵢ) - 1
    cumulative_since_2020_pct NUMERIC(8,3),
    cumulative_12mo_pct NUMERIC(8,3),
    cumulative_24mo_pct NUMERIC(8,3),
    
    -- Counts
    filing_count_total INTEGER,
    filing_count_12mo INTEGER,
    filing_count_24mo INTEGER,
    
    -- Latest filing info
    last_filing_date DATE,
    last_change_pct NUMERIC(8,3),
    
    computed_at TIMESTAMP DEFAULT NOW(),
    
    UNIQUE(carrier_id, as_of_date)
);

CREATE INDEX IF NOT EXISTS idx_gold_carrier_metrics_date ON gold.carrier_cumulative_metrics(as_of_date);
CREATE INDEX IF NOT EXISTS idx_gold_carrier_metrics_carrier ON gold.carrier_cumulative_metrics(carrier_id);

-- Statewide summary metrics
CREATE TABLE IF NOT EXISTS gold.statewide_summary (
    id SERIAL PRIMARY KEY,
    state TEXT DEFAULT 'LA',
    as_of_date DATE DEFAULT CURRENT_DATE,
    
    -- Aggregates
    total_carriers INTEGER,
    active_carriers_12mo INTEGER,
    total_filings INTEGER,
    filings_12mo INTEGER,
    
    -- Rate change stats
    avg_change_12mo_pct NUMERIC(8,3),
    median_change_12mo_pct NUMERIC(8,3),
    increases_12mo INTEGER,
    decreases_12mo INTEGER,
    
    -- Cumulative statewide (weighted by policyholders)
    weighted_cumulative_12mo_pct NUMERIC(8,3),
    
    computed_at TIMESTAMP DEFAULT NOW(),
    
    UNIQUE(state, as_of_date)
);

-- Carrier + Product Line cumulative metrics (primary table)
CREATE TABLE IF NOT EXISTS gold.carrier_product_cumulative_metrics (
    id SERIAL PRIMARY KEY,
    carrier_id INTEGER REFERENCES silver.stg_carriers(carrier_id),
    company_name TEXT NOT NULL,
    product_line TEXT NOT NULL,
    state TEXT DEFAULT 'LA',
    as_of_date DATE DEFAULT CURRENT_DATE,
    
    -- Cumulative stacking: ∏(1 + rᵢ) - 1
    cumulative_since_2020_pct NUMERIC(8,3),
    cumulative_12mo_pct NUMERIC(8,3),
    cumulative_24mo_pct NUMERIC(8,3),
    
    -- Counts
    filing_count_total INTEGER,
    filing_count_12mo INTEGER,
    filing_count_24mo INTEGER,
    
    -- Latest filing info
    last_filing_date DATE,
    last_change_pct NUMERIC(8,3),
    
    computed_at TIMESTAMP DEFAULT NOW(),
    
    UNIQUE(carrier_id, product_line, as_of_date)
);

CREATE INDEX IF NOT EXISTS idx_gold_product_metrics_date ON gold.carrier_product_cumulative_metrics(as_of_date);
CREATE INDEX IF NOT EXISTS idx_gold_product_metrics_carrier ON gold.carrier_product_cumulative_metrics(carrier_id);
CREATE INDEX IF NOT EXISTS idx_gold_product_metrics_product ON gold.carrier_product_cumulative_metrics(product_line);

-------------------------------------------------
-- GOLD LAYER - Materialized Views
-- These pre-compute expensive aggregations for fast API queries
-------------------------------------------------

-- Classification summary by type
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

-- Monthly market trend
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

-- Carrier monthly history (time series per carrier)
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

-- Indexes on materialized views for fast lookups
CREATE UNIQUE INDEX IF NOT EXISTS idx_classification_summary_type ON gold.classification_summary(classification_type);
CREATE UNIQUE INDEX IF NOT EXISTS idx_monthly_market_trend_month ON gold.monthly_market_trend(month);
CREATE INDEX IF NOT EXISTS idx_carrier_monthly_history_company ON gold.carrier_monthly_history(company_name);
CREATE INDEX IF NOT EXISTS idx_carrier_monthly_history_month ON gold.carrier_monthly_history(month);
