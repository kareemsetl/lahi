# LAHI — Louisiana Home Insurance Tracker

**Track cumulative rate increases for Louisiana homeowners insurance.**

**Site:** https://kareemsetl.github.io/lahi/

LAHI monitors rate filings from the Louisiana Department of Insurance, calculates cumulative impacts, and presents the data in a way that anyone can understand.

## Why This Exists

Louisiana homeowners face some of the highest insurance rates in the nation. Most people see individual rate increases ("+10% this year") but don't realize how they compound over time. LAHI shows the real cumulative impact.

## Get the data

Everything the site shows is published as files, refreshed regularly from the
[LDI rate filing search](https://pcconsumerratefilingsearch.ldi.la.gov/).
Download them from the [`data-latest` release](https://github.com/kareemsetl/lahi/releases/tag/data-latest)
or straight from the site:

| File | What it is |
|------|------------|
| [`filings.csv`](https://kareemsetl.github.io/lahi/data/filings.csv) | Every homeowners filing, with requested/approved change and LAHI's impact classification |
| [`carriers.csv`](https://kareemsetl.github.io/lahi/data/carriers.csv) | Cumulative rate change per carrier (since 2020, 12 and 24 months) |
| [`carrier_products.csv`](https://kareemsetl.github.io/lahi/data/carrier_products.csv) | The same, per carrier and product line |
| [`monthly_trend.csv`](https://kareemsetl.github.io/lahi/data/monthly_trend.csv) | Statewide filings and average approved change by month |
| [`classification_summary.csv`](https://kareemsetl.github.io/lahi/data/classification_summary.csv) | Filing counts by impact type |
| [`lahi.db`](https://kareemsetl.github.io/lahi/data/lahi.db) | The whole SQLite database, for your own queries |
| [`ldi_homeowners_latest.xlsx`](https://kareemsetl.github.io/lahi/data/ldi_homeowners_latest.xlsx) | The raw LDI export the data was built from |
| `*.json` | What the site reads; `meta.json` says when the data was refreshed |

## How it runs

There's no server: the data lives in the `data-latest` release and the site is
static files on GitHub Pages.

**Refreshing the data** happens on a home connection, because LDI's Cloudflare
check blocks GitHub's servers:

```bash
npm run publish-data        # scrape LDI, run the ETL, publish the files, redeploy the site
```

That script:

1. Starts from `data/lahi.db` (or downloads the published one).
2. Uses Playwright to download the Homeowners export from the LDI portal, then
   visits each new filing's detail page for what the export leaves out: product,
   SERFF tracking number, company reference, filing provision, dollar impact,
   final action and its date (`etl/scrape.ts`, `etl/enrich_products.ts`).
3. Loads filings into SQLite and computes cumulative metrics (`etl/load.ts`).
4. Writes the JSON, CSV and database files (`etl/export.ts`) and uploads them to
   the release.
5. Triggers the [`data-and-site.yml`](.github/workflows/data-and-site.yml)
   workflow, which builds the site from the release and deploys it. Pushes to
   `main` redeploy the same way.

### Dates

LDI's export no longer includes the date a filing was received, so:

| Field | Meaning |
|-------|---------|
| `dateReceived` | When LDI received the filing. Empty for current data; LDI stopped publishing it. |
| `actionDate` | LDI's "Date Status": when the filing reached its current status, e.g. approval. |
| `filingDate` | The date used for timelines and the 12/24-month windows: `dateReceived`, else `actionDate`, else the new-business effective date if it is not in the future. Empty for pending filings. |
| `effectiveDateNew`, `effectiveDateRenewal` | When the change takes effect for new and renewing policies. These can be months ahead. |

### More detail per filing

Each filing's SERFF tracking number leads to the insurer's actual submission on
[SERFF Filing Access](https://filingaccess.serff.com/sfa/home/LA): the
submission date, disposition, rate pages and the explanatory/actuarial memo.
Choose Property & Casualty and search by SERFF Tracking Number. Filings appear
there once they close. SERFF's terms prohibit automated downloading, so LAHI
links to it rather than collecting from it.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Vite, Recharts
- **Data:** SQLite (better-sqlite3) via Drizzle ORM
- **Pipeline:** Playwright scraper + TypeScript ETL in `etl/`
- **Hosting:** GitHub Pages; data on GitHub Releases

## Local development

Requires Node 22+ and [Bun](https://bun.sh).

```bash
git clone https://github.com/kareemsetl/lahi.git
cd lahi
bun install

# Either pull the published database...
mkdir -p data && gh release download data-latest --repo kareemsetl/lahi --pattern lahi.db --dir data
# ...or build it yourself by scraping LDI (a few minutes)
npx playwright install chromium && npm run etl

npm run export   # writes public/data/
npm run dev      # http://localhost:5173
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run etl` | Scrape LDI, enrich, load and compute metrics |
| `npm run etl:load -- <file.xlsx>` | Load an existing LDI export |
| `npm run etl:enrich` | Fetch detail pages for filings that are missing them |
| `npm run export` | Write the public dataset to `public/data/` |
| `npm run publish-data` | Scrape, export, publish the release and redeploy the site |
| `npm run dev` | Dev server |
| `npm run build` | Production build (`BASE_PATH=/lahi/` for Pages) |
| `npm run db:studio` | Browse the database in Drizzle Studio |

## Project structure

```
etl/            Scraper, parser, loader, enrichment, export, schema.sql
server/db/      SQLite connection and Drizzle schema (used by the ETL)
server/filingImpact.ts  Plain-English classification of each filing
src/            React site; src/api/client.ts reads public/data/*.json
legacy/airflow/ The original Airflow pipeline, retired; kept for history
```

## Environment variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_PATH` | SQLite file | `./data/lahi.db` |
| `LANDING_DIR` | Where downloaded xlsx exports go | `./data/landing` |
| `BASE_PATH` | Site base path at build time | `/` |

## Data sources

- **LDI P&C consumer rate filing search:** [pcconsumerratefilingsearch.ldi.la.gov](https://pcconsumerratefilingsearch.ldi.la.gov/)
- **SERFF:** [filingaccess.serff.com/sfa/home/LA](https://filingaccess.serff.com/sfa/home/LA)
- **NAIC:** [naic.org](https://content.naic.org/cis_consumer_information.htm)

LAHI is an independent project and is not affiliated with the Louisiana
Department of Insurance. Check the source filing before relying on a number.

## License

- **Code:** [MIT](LICENSE).
- **Data** (the files in the `data-latest` release and under `/data` on the site):
  [CC BY 4.0](LICENSE-DATA). Use it for anything, including commercially, as long
  as you credit "LAHI (github.com/kareemsetl/lahi), from Louisiana Department of
  Insurance rate filings".

The underlying filings are public records published by the Louisiana Department
of Insurance; the license covers LAHI's compilation, cleaning and derived
metrics, not LDI's own records.

---

Built to help Louisiana homeowners understand their insurance costs.
