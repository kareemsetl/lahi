# LAHI — Setup & Operations Runbook

## What This Is

LAHI (Louisiana Homeowners Insurance) is a single-deployable web app that:

1. **Scrapes** homeowners rate filings from the LDI portal once a day
2. **Loads** them into a SQLite file and computes cumulative rate metrics
3. **Serves** an API + React dashboard from that file

One repo. One Docker image. One Lightsail box. No Airflow, no Postgres, no VPC.

---

## Architecture

```
┌──────────────────────── Lightsail instance (2 GB) ────────────────────────┐
│                                                                            │
│   caddy :80/:443 ──▶ web :8080 (Express API + React SPA)                   │
│                          │ reads                                           │
│                          ▼                                                 │
│                   /opt/lahi/data/lahi.db  (SQLite, WAL mode)               │
│                          ▲                                                 │
│                          │ writes (one transaction per run)                │
│   cron 06:00 UTC ──▶ docker compose run --rm etl                           │
│                      scrape (Playwright) → parse → enrich → filter → load  │
└────────────────────────────────────────────────────────────────────────────┘
```

### File Structure

```
lahi-frontend/
├── etl/
│   ├── cli.ts              # full | scrape | load | init | enrich
│   ├── scrape.ts           # Playwright: download the Homeowners xlsx export
│   ├── parse.ts            # xlsx → FilingRow[]
│   ├── enrich_products.ts  # Detail-page scraper → product_mapping table
│   ├── load.ts             # Silver upserts + gold metrics, one transaction
│   ├── schema.sql          # SQLite DDL (applied automatically)
│   └── seed/product_mapping.json  # Enrichment cache so a fresh DB skips ~900 detail pages
├── server/
│   ├── index.ts            # API routes + SPA serving
│   ├── db/                 # better-sqlite3 + Drizzle
│   └── filingImpact.ts     # Rule-based filing classifier
├── src/                    # React frontend (Vite)
├── Dockerfile              # Playwright base image; web + etl share it
├── docker-compose.yml      # web, caddy, etl (profile)
└── ops/lightsail/
    ├── create-instance.sh  # Provision instance, static IP, firewall, key pair
    ├── deploy.sh           # rsync source, build on the box, start stack, install cron
    ├── run-etl.sh          # Trigger the ETL right now
    ├── cloud-init.sh       # First-boot: Docker + swap
    └── Caddyfile
```

---

## Local Development

```bash
npm install --legacy-peer-deps
npx playwright install chromium
cp .env.example .env

npm run etl            # scrape + load (creates data/lahi.db, ~1 min)
npm run dev:all        # API on :3001, Vite on :5173
```

### ETL Commands

```bash
npm run etl                      # Full run: scrape → parse → enrich → filter → load
npm run etl:scrape               # Download the xlsx only (to data/landing/)
npm run etl:load -- <file.xlsx>  # Load an existing export
npm run etl:init                 # Create tables + seed product_mapping
npm run etl:enrich               # Backfill product_mapping for filings in the DB
```

### Production mode locally

```bash
npm run build && npm start       # serves API + dist/ on :3001
```

---

## Deploying to AWS Lightsail

Everything is done from the CLI. You need `aws` configured with Lightsail permissions.

### First time

```bash
# 1. Create the instance (Ubuntu 24.04, 2 GB, static IP, ports 22/80/443).
#    Writes the SSH key to ~/.ssh/lahi-qa-key.pem. Takes ~3 minutes.
ops/lightsail/create-instance.sh

# 2. Deploy. Builds the image on the box, starts web + caddy, installs the cron.
#    SITE_HOST defaults to <ip>.sslip.io which needs no DNS and gets a real cert.
ops/lightsail/deploy.sh

# 3. Load data for the first time (~1 min; enrichment of new filings adds a few seconds each)
ops/lightsail/run-etl.sh
```

With your own domain: point an A record at the static IP, then
`SITE_HOST=lahi.example.com ops/lightsail/deploy.sh`.

### Every subsequent deploy

```bash
ops/lightsail/deploy.sh
```

### Sizes and cost

| `BUNDLE_ID` | RAM | Approx. monthly |
|---|---|---|
| `micro_3_0` | 1 GB | ~$7 |
| `small_3_0` (default) | 2 GB | ~$12 |

1 GB works for the web server alone; the daily Chromium run is what needs the
headroom. The 1 GB swap file from cloud-init is a safety net, not a plan.

---

## Operations

```bash
IP=$(aws lightsail get-static-ip --static-ip-name lahi-qa-ip --query staticIp.ipAddress --output text)
SSH="ssh -i ~/.ssh/lahi-qa-key.pem ubuntu@$IP"

# Health
curl https://$(echo $IP | tr . -).sslip.io/api/health

# Logs
$SSH 'cd /opt/lahi/app && docker compose logs --tail=100 web'
$SSH 'tail -100 /opt/lahi/logs/etl.log'

# Data freshness
$SSH 'docker run --rm -v /opt/lahi/data:/d alpine/sqlite /d/lahi.db \
  "SELECT source_file, rows_processed, completed_at FROM ingestion_log ORDER BY log_id DESC LIMIT 5"'

# Run the ETL now
ops/lightsail/run-etl.sh

# Back up the database (tiny; safe to copy while the app runs thanks to WAL)
$SSH 'docker run --rm -v /opt/lahi/data:/d alpine/sqlite /d/lahi.db ".backup /d/backup.db"'
scp -i ~/.ssh/lahi-qa-key.pem ubuntu@$IP:/opt/lahi/data/backup.db ./lahi-backup.db
```

### Tear down

```bash
aws lightsail delete-instance --instance-name lahi-qa
aws lightsail release-static-ip --static-ip-name lahi-qa-ip
aws lightsail delete-key-pair --key-pair-name lahi-qa-key
```

---

## Data Pipeline Details

### Source

- **URL**: `https://pcconsumerratefilingsearch.ldi.la.gov/`
- **Behind Cloudflare**, so the scraper drives a real Chromium via Playwright
- **Export**: xlsx, ~1,000 rows for the Homeowners line of business

### Enrichment

The Homeowners search also returns Dwelling, Mobile Home, Condo and Renters
products. The export does not say which is which, so the ETL opens each new
filing's detail page once and stores the "Brief Description" in
`product_mapping`. Filings whose detail page is still empty on LDI's side are
retried weekly.

### Silver → Gold

- **Cumulative stacking**: `EXP(SUM(LN(1 + pct/100))) - 1` per carrier + product line
- Only Approved / unspecified statuses count
- `carrier_cumulative_metrics` is the Homeowners-only subset the UI reads
- `classification_summary` and `monthly_market_trend` are rebuilt every run
  (they replaced Postgres materialized views)

### Concurrency

The API and the ETL open the same file. WAL journal mode lets readers keep
going while the ETL writes, and the load is a single transaction, so a request
sees either the previous run or the new one, never a partial state.

### Common issues

- **Scraper times out**: LDI changed selectors, or Cloudflare is slow. Check `etl/scrape.ts`.
- **All new filings "no detail record yet"**: LDI has not published detail pages; they retry in 7 days.
- **`database is locked`**: something held a write for >5 s. Rerun; the busy timeout is 5 s.
