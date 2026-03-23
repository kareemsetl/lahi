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
