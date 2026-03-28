-- Silver layer bootstrap schema for LAHI.
-- Keep this aligned with the runtime tables used by `lahi-frontend/server/db/schema.ts`
-- and the Airflow DAGs in `dags/lahi/`.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS silver;

CREATE TABLE IF NOT EXISTS silver.stg_carriers (
    carrier_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    naic_code TEXT,
    first_seen_at TIMESTAMP,
    last_seen_at TIMESTAMP,
    filing_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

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
    requested_change_pct NUMERIC(10, 4),
    final_change_pct NUMERIC(10, 4),
    requested_impact_dollars NUMERIC(14, 2),
    final_impact_dollars NUMERIC(14, 2),
    policyholders_affected INTEGER,
    filing_status TEXT,
    source_file TEXT,
    source_url TEXT,
    source_hash TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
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
    completed_at TIMESTAMP DEFAULT NOW()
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
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(filing_id)
);

CREATE INDEX IF NOT EXISTS idx_filing_classifications_filing ON silver.filing_classifications(filing_id);
CREATE INDEX IF NOT EXISTS idx_filing_classifications_type ON silver.filing_classifications(classification_type);

CREATE TABLE IF NOT EXISTS silver.stg_rate_impacts_statewide (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filing_id INTEGER REFERENCES silver.stg_filings(id),
    carrier_id UUID REFERENCES silver.stg_carriers(carrier_id),
    state TEXT,
    effective_date DATE,
    requested_change_pct NUMERIC(10, 4),
    final_change_pct NUMERIC(10, 4),
    source_confidence TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);
