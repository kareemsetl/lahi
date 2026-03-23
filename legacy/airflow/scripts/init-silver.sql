-- Silver layer schema for LAHI
-- Run this against the lahi_db database

CREATE SCHEMA IF NOT EXISTS silver;

-- Carriers table
CREATE TABLE IF NOT EXISTS silver.stg_carriers (
    carrier_id SERIAL PRIMARY KEY,
    company_name TEXT NOT NULL UNIQUE,
    normalized_name TEXT,  -- Cleaned/standardized name
    first_seen_date DATE,
    last_seen_date DATE,
    filing_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Main filings table
CREATE TABLE IF NOT EXISTS silver.stg_filings (
    filing_id SERIAL PRIMARY KEY,
    carrier_id INTEGER REFERENCES silver.stg_carriers(carrier_id),
    company_name TEXT NOT NULL,
    date_received TIMESTAMP,
    description TEXT,
    product_line TEXT,  -- Homeowners, Dwelling, Mobile Homeowners, etc.
    requested_pct NUMERIC(8,3),
    final_pct NUMERIC(8,3),
    requested_dollars NUMERIC(14,2),
    final_dollars NUMERIC(14,2),
    policyholders INTEGER,
    effective_date_new DATE,
    effective_date_renewal DATE,
    filing_status TEXT,
    source_file TEXT,
    ingested_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(company_name, date_received, description)
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_filings_carrier ON silver.stg_filings(carrier_id);
CREATE INDEX IF NOT EXISTS idx_filings_date ON silver.stg_filings(date_received);
CREATE INDEX IF NOT EXISTS idx_filings_status ON silver.stg_filings(filing_status);
CREATE INDEX IF NOT EXISTS idx_filings_product_line ON silver.stg_filings(product_line);

-- Ingestion log
CREATE TABLE IF NOT EXISTS silver.ingestion_log (
    log_id SERIAL PRIMARY KEY,
    source_file TEXT NOT NULL,
    rows_processed INTEGER,
    rows_inserted INTEGER,
    rows_updated INTEGER,
    started_at TIMESTAMP,
    completed_at TIMESTAMP DEFAULT NOW()
);

-- Filing classifications (rule-based classifier output)
CREATE TABLE IF NOT EXISTS silver.filing_classifications (
    id SERIAL PRIMARY KEY,
    filing_id INTEGER NOT NULL REFERENCES silver.stg_filings(id),
    classification_type TEXT NOT NULL,
    confidence_score NUMERIC(4,3) DEFAULT 0.800,
    classifier_version TEXT DEFAULT 'rule-based-v1',
    manually_reviewed BOOLEAN DEFAULT FALSE,
    reviewed_by TEXT,
    reviewed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(filing_id, classification_type)
);

CREATE INDEX IF NOT EXISTS idx_filing_classifications_filing ON silver.filing_classifications(filing_id);
CREATE INDEX IF NOT EXISTS idx_filing_classifications_type ON silver.filing_classifications(classification_type);
