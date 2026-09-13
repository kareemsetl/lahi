# LAHI — Setup & Operations Runbook

## What This Is

LAHI (Louisiana Homeowners Insurance) is a single-deployable web app that:
1. **ETLs** homeowners insurance rate filing data from the LDI portal daily
2. **Serves** an API + React dashboard comparing carrier rate changes

One repo. One Docker image. One `git push` to deploy. No Airflow, no EC2, no CloudFormation.

---

## Architecture (3 components, 1 repo)

```
┌─────────────────────────────────────────────────────┐
│                    Railway                           │
│                                                      │
│  ┌─────────────┐     ┌──────────────────────────┐   │
│  │  Web Service │────▶│  Managed PostgreSQL       │   │
│  │  (Express +  │     │  (lahi_db)                │   │
│  │   React SPA) │     │                           │   │
│  └─────────────┘     │  silver.stg_filings       │   │
│         ▲             │  silver.stg_carriers      │   │
│         │             │  gold.carrier_*_metrics   │   │
│  ┌──────┴──────┐      │  gold.statewide_summary   │   │
│  │ Cron Service │────▶│  gold.*_mat_views         │   │
│  │ (npm run etl)│      └──────────────────────────┘   │
│  │ Daily 6am UTC│                                    │
│  └─────────────┘                                    │
└─────────────────────────────────────────────────────┘
```

### File Structure
```
lahi-frontend/
├── etl/                    # ETL pipeline (TypeScript)
│   ├── cli.ts             # CLI entry point: scrape → parse → load → gold
│   ├── scrape.ts          # Playwright scraper (downloads xlsx from LDI)
│   ├── parse.ts           # XLSX parser (splits combined fields into 11 columns)
│   ├── load.ts            # DB loader (silver upserts + gold computation)
│   └── init-db.sql        # Database DDL (schemas, tables, mat views)
├── server/                 # Express API + static frontend serving
│   ├── index.ts           # API routes + SPA static serving
│   ├── db/                # Drizzle ORM schema + connection
│   └── filingImpact.ts    # Rule-based filing classifier
├── src/                    # React frontend (Vite)
├── Dockerfile             # Single image: API + frontend + Playwright
├── railway.toml           # Railway config: web + cron services
└── package.json           # Scripts: etl, etl:scrape, etl:load, etl:init
```

---

## Local Development

### Prerequisites
- Node 22+ (check: `node --version`)
- Docker Desktop (for local Postgres)

### First-time Setup
```bash
cd ~/Git/lahi-frontend
npm install --legacy-peer-deps
npx playwright install chromium

# Start local Postgres
docker run -d --name lahi-pg -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=lahi_db -p 5432:5432 postgres:17

# Create .env
cat > .env << 'EOF'
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/lahi_db
PORT=3001
EOF

# Initialize database tables
npm run etl:init

# Load data from existing xlsx (or scrape fresh)
npm run etl:load -- /path/to/ldi_homeowners_2026-03-21.xlsx

# Start API + frontend dev servers
npm run dev:all
```

### ETL Commands
```bash
npm run etl           # Full run: scrape → parse → load (daily job)
npm run etl:scrape    # Download xlsx only (saves to data/landing/)
npm run etl:load -- <file>  # Load from existing xlsx file
npm run etl:init      # Create/verify database tables
```

---

## Deploying to Railway

### One-Time Setup
```bash
# 1. Install Railway CLI
npm install -g @railway/cli
railway login

# 2. Create project with Postgres + web + cron
railway init
railway add --database postgres  # Creates managed Postgres

# 3. Link repo and set variables
railway link
railway variables set DATABASE_URL=$RAILWAY_POSTGRES_URL
railway variables set PG_SSL=true
railway variables set PG_SSL_REJECT_UNAUTHORIZED=false
railway variables set NODE_ENV=production

# 4. Deploy
railway up

# 5. Initialize database (one-time)
railway run npm run etl:init
```

### How Deploy Works
- `git push` (or `railway up`) triggers Railway build
- Dockerfile builds frontend (`vite build`) → serves from Express
- Railway detects `railway.toml` → creates web + cron services
- Web service: `npm run start:api` (Express on port 8080)
- Cron service: `npm run etl` daily at 6am UTC (1am CST)

### Postgres Connection
Railway auto-injects `DATABASE_URL`. The app reads it directly — no manual config needed.

---

## Agent Operations (for AI agents)

### Check if ETL ran successfully
```bash
# Check latest ingestion log
railway run psql $DATABASE_URL -c "
  SELECT source_file, rows_processed, rows_inserted, completed_at
  FROM silver.ingestion_log
  ORDER BY completed_at DESC LIMIT 5;
"

# Check data freshness
railway run psql $DATABASE_URL -c "
  SELECT as_of_date, total_filings, total_carriers
  FROM gold.statewide_summary
  ORDER BY as_of_date DESC LIMIT 3;
"
```

### Manually trigger ETL
```bash
railway run npm run etl
```

### Fix common issues
```bash
# LDI site changed selectors → update etl/scrape.ts
# Scraper timeout → check if Cloudflare is blocking (increase timeout in scrape.ts)
# DB connection issues → check DATABASE_URL in Railway dashboard
# Empty results → verify xlsx downloaded correctly (check data/landing/)
```

### Health Check
```bash
curl https://<your-app>.up.railway.app/api/health
# Expected: {"status":"healthy","database":"connected",...}
```

---

## Data Pipeline Details

### Source
- **URL**: `https://pcconsumerratefilingsearch.ldi.la.gov/`
- **Behind Cloudflare** — requires headless browser (Playwright/Chromium)
- **Export**: XLSX with 8 combined columns, ~5,200 rows

### XLSX → Silver Mapping
| XLSX Column | Parsed Into |
|---|---|
| Company Name | `company_name` |
| Date Recieved (Excel serial) | `date_received` (ISO date) |
| Description | `description` + `product_line` (extracted) |
| Overall % Impact | `requested_change_pct` + `final_change_pct` |
| Overall $ Impact | `requested_impact_dollars` + `final_impact_dollars` |
| # Policy Holders | `policyholders_affected` |
| Effective Dates | `effective_date_new` + `effective_date_renewal` |
| Filing Status | `filing_status` |

### Silver → Gold
- **Cumulative stacking**: `EXP(SUM(LN(1 + pct/100))) - 1` per carrier+product_line
- **Only Approved/NULL/NaN statuses** included in rate calculations
- **carrier_cumulative_metrics**: Homeowners-only subset
- **Materialized views**: classification_summary, monthly_market_trend, carrier_monthly_history

### Product Line Extraction
Description text → product line:
- "mobile" + "home" → Mobile Homeowners
- "dwelling" → Dwelling
- "condo" → Condo
- "tenant"/"renter" → Renters
- "homeowner" → Homeowners
- (default) → Other

---

## What Was Removed (vs. old Airflow setup)
- ❌ Airflow (3 containers + metadata DB for 2 daily jobs)
- ❌ `lahi-airflow` repo (entire repo — 200 lines of logic ported to TS)
- ❌ S3 storage class (dead code, never used)
- ❌ EC2 + CloudFormation deploy
- ❌ CSV intermediate format (xlsx → DB directly)
- ❌ xlsx→CSV format mismatch bug (scraper saved .xlsx, DAG globbed .csv)
- ❌ Duplicate TypeScript classifier (server/filingImpact.ts already existed)
- ❌ Stale `src/db/schema.ts` (drizzle.config.ts pointed at wrong file)
