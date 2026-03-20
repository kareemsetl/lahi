-- Create the LAHI target database
CREATE DATABASE lahi_db;

-- Connect to lahi_db and create schemas
\c lahi_db;

-- Bronze: raw ingested data
CREATE SCHEMA IF NOT EXISTS bronze;

-- Silver: cleaned/normalized data
CREATE SCHEMA IF NOT EXISTS silver;

-- Gold: aggregated/derived metrics
CREATE SCHEMA IF NOT EXISTS gold;

-- Legacy schemas (kept for compatibility)
CREATE SCHEMA IF NOT EXISTS landing;
CREATE SCHEMA IF NOT EXISTS staging;
CREATE SCHEMA IF NOT EXISTS warehouse;

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE lahi_db TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA bronze TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA silver TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA gold TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA landing TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA staging TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA warehouse TO airflow;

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
    first_seen_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_seen_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Rate filings table
CREATE TABLE IF NOT EXISTS silver.stg_filings (
    id SERIAL PRIMARY KEY,
    filing_number TEXT NOT NULL,
    serff_tracking_number TEXT,
    carrier_id UUID REFERENCES silver.stg_carriers(carrier_id),
    company_name TEXT,
    company_reference TEXT,
    state TEXT DEFAULT 'LA',
    line_of_business TEXT DEFAULT 'Homeowners',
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
    source_url TEXT,
    source_hash TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(filing_number, company_name)
);

-- Rate impacts statewide
CREATE TABLE IF NOT EXISTS silver.stg_rate_impacts_statewide (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filing_id INTEGER REFERENCES silver.stg_filings(id),
    carrier_id UUID REFERENCES silver.stg_carriers(carrier_id),
    state TEXT DEFAULT 'LA',
    effective_date DATE,
    requested_change_pct NUMERIC(8,3),
    final_change_pct NUMERIC(8,3),
    source_confidence TEXT DEFAULT 'parsed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_filings_company_name ON silver.stg_filings(company_name);
CREATE INDEX IF NOT EXISTS idx_filings_action_date ON silver.stg_filings(action_date);
CREATE INDEX IF NOT EXISTS idx_filings_status ON silver.stg_filings(filing_status);
CREATE INDEX IF NOT EXISTS idx_filings_carrier_id ON silver.stg_filings(carrier_id);

-- ============================================
-- GOLD LAYER: Materialized views for analytics
-- ============================================

-- Will be created by DAGs after data is loaded
