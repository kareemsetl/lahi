-- Migration: Add product_line support
-- Run this to add product line tracking

-- 1. Add product_line column to silver.stg_filings
ALTER TABLE silver.stg_filings 
ADD COLUMN IF NOT EXISTS product_line TEXT;

-- 2. Create index for product_line queries
CREATE INDEX IF NOT EXISTS idx_filings_product_line 
ON silver.stg_filings(product_line);

-- 3. Create new gold table for carrier+product metrics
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

CREATE INDEX IF NOT EXISTS idx_gold_product_metrics_date 
ON gold.carrier_product_cumulative_metrics(as_of_date);

CREATE INDEX IF NOT EXISTS idx_gold_product_metrics_carrier 
ON gold.carrier_product_cumulative_metrics(carrier_id);

CREATE INDEX IF NOT EXISTS idx_gold_product_metrics_product 
ON gold.carrier_product_cumulative_metrics(product_line);

-- 4. Backfill product_line from existing descriptions
UPDATE silver.stg_filings
SET product_line = CASE
    WHEN description ILIKE '%mobile%home%' THEN 'Mobile Homeowners'
    WHEN description ILIKE '%dwelling%' THEN 'Dwelling'
    WHEN description ILIKE '%condo%' THEN 'Condo'
    WHEN description ILIKE '%tenant%' OR description ILIKE '%renter%' THEN 'Renters'
    WHEN description ILIKE '%home choice%' THEN 'Home Choice'
    WHEN description ILIKE '%homeowner%' THEN 'Homeowners'
    ELSE 'Other'
END
WHERE product_line IS NULL;
