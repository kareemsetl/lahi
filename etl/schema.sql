-- LAHI SQLite schema
-- Single file database. "silver" tables hold normalized filings, "gold" tables hold
-- derived metrics that the ETL rebuilds at the end of every run.
-- Dates are stored as ISO-8601 text (YYYY-MM-DD); timestamps as ISO-8601 UTC text.

-- ============================================
-- SILVER LAYER
-- ============================================

CREATE TABLE IF NOT EXISTS carriers (
    carrier_id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    naic_code TEXT,
    first_seen_at TEXT,
    last_seen_at TEXT,
    filing_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS filings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filing_number TEXT NOT NULL,
    serff_tracking_number TEXT,
    carrier_id TEXT REFERENCES carriers(carrier_id),
    company_name TEXT,
    company_reference TEXT,
    state TEXT,
    line_of_business TEXT,
    filing_type TEXT,
    filing_provision TEXT,
    description TEXT,
    date_received TEXT,
    -- LDI's "Date Status": when the filing reached its current status (e.g. approval)
    action_date TEXT,
    -- Date used for timelines and metrics: received if known, else action date,
    -- else the new-business effective date when it is not in the future.
    filing_date TEXT,
    effective_date_new TEXT,
    effective_date_renewal TEXT,
    requested_change_pct REAL,
    final_change_pct REAL,
    requested_impact_dollars REAL,
    final_impact_dollars REAL,
    policyholders_affected INTEGER,
    filing_status TEXT,
    source_file TEXT,
    source_url TEXT,
    source_hash TEXT,
    created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    product_line TEXT,
    UNIQUE (filing_number, company_name)
);

CREATE INDEX IF NOT EXISTS idx_filings_carrier ON filings(carrier_id);
CREATE INDEX IF NOT EXISTS idx_filings_company_name ON filings(company_name);
CREATE INDEX IF NOT EXISTS idx_filings_date_received ON filings(date_received);
CREATE INDEX IF NOT EXISTS idx_filings_filing_date ON filings(filing_date);
CREATE INDEX IF NOT EXISTS idx_filings_status ON filings(filing_status);
CREATE INDEX IF NOT EXISTS idx_filings_product_line ON filings(product_line);

CREATE TABLE IF NOT EXISTS ingestion_log (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_file TEXT NOT NULL,
    rows_processed INTEGER,
    rows_inserted INTEGER,
    rows_updated INTEGER,
    started_at TEXT,
    completed_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS filing_classifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filing_id INTEGER NOT NULL UNIQUE REFERENCES filings(id),
    classification_type TEXT NOT NULL,
    confidence_score REAL,
    classifier_version TEXT,
    manually_reviewed INTEGER DEFAULT 0,
    reviewed_by TEXT,
    reviewed_at TEXT,
    created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_filing_classifications_type ON filing_classifications(classification_type);

-- Enriched from LDI detail pages: distinguishes true Homeowners filings from
-- other residential products (Dwelling, Mobile Home, Condo, ...), and carries the
-- per-filing details the xlsx export leaves out.
CREATE TABLE IF NOT EXISTS product_mapping (
    filing_number TEXT PRIMARY KEY,
    brief_description TEXT,
    line_of_business TEXT,
    item_type TEXT,
    final_action TEXT,
    is_homeowners INTEGER DEFAULT 0,
    detailed_description TEXT,
    serff_tracking_number TEXT,
    company_reference TEXT,
    filing_provision TEXT,
    requested_impact_dollars REAL,
    final_impact_dollars REAL,
    date_status TEXT,
    -- Bumped when the detail scraper captures new fields, so older rows are re-fetched
    detail_version INTEGER DEFAULT 0,
    enriched_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ============================================
-- GOLD LAYER (rebuilt by the ETL)
-- ============================================

CREATE TABLE IF NOT EXISTS carrier_cumulative_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    carrier_id TEXT NOT NULL REFERENCES carriers(carrier_id),
    company_name TEXT NOT NULL,
    as_of_date TEXT NOT NULL,
    cumulative_since_2020_pct REAL,
    cumulative_12mo_pct REAL,
    cumulative_24mo_pct REAL,
    filing_count_total INTEGER,
    filing_count_12mo INTEGER,
    filing_count_24mo INTEGER,
    last_filing_date TEXT,
    last_change_pct REAL,
    computed_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (carrier_id, as_of_date)
);

CREATE INDEX IF NOT EXISTS idx_gold_carrier_metrics_date ON carrier_cumulative_metrics(as_of_date);

CREATE TABLE IF NOT EXISTS carrier_product_cumulative_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    carrier_id TEXT NOT NULL REFERENCES carriers(carrier_id),
    company_name TEXT NOT NULL,
    product_line TEXT NOT NULL,
    as_of_date TEXT NOT NULL,
    cumulative_since_2020_pct REAL,
    cumulative_12mo_pct REAL,
    cumulative_24mo_pct REAL,
    filing_count_total INTEGER,
    filing_count_12mo INTEGER,
    filing_count_24mo INTEGER,
    last_filing_date TEXT,
    last_change_pct REAL,
    computed_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (carrier_id, product_line, as_of_date)
);

CREATE INDEX IF NOT EXISTS idx_gold_product_metrics_date ON carrier_product_cumulative_metrics(as_of_date);
CREATE INDEX IF NOT EXISTS idx_gold_product_metrics_carrier ON carrier_product_cumulative_metrics(carrier_id);

CREATE TABLE IF NOT EXISTS statewide_summary (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    state TEXT NOT NULL DEFAULT 'LA',
    as_of_date TEXT NOT NULL,
    total_carriers INTEGER,
    active_carriers_12mo INTEGER,
    total_filings INTEGER,
    filings_12mo INTEGER,
    avg_change_12mo_pct REAL,
    increases_12mo INTEGER,
    decreases_12mo INTEGER,
    computed_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (state, as_of_date)
);

-- Replaces the Postgres materialized views. Fully rebuilt each ETL run.
CREATE TABLE IF NOT EXISTS classification_summary (
    classification_type TEXT PRIMARY KEY,
    state TEXT,
    as_of_date TEXT,
    filing_count INTEGER,
    filing_count_12mo INTEGER,
    avg_confidence REAL,
    reviewed_count INTEGER,
    avg_approved_change_pct REAL,
    pct_of_total REAL
);

CREATE TABLE IF NOT EXISTS monthly_market_trend (
    month TEXT PRIMARY KEY,
    state TEXT,
    avg_approved_change_pct REAL,
    filing_count INTEGER,
    carrier_count INTEGER,
    increase_count INTEGER,
    decrease_count INTEGER,
    flat_count INTEGER,
    unknown_count INTEGER,
    pct_increasing REAL
);
