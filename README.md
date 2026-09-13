# LAHI — Louisiana Home Insurance Tracker

**Track cumulative rate increases for Louisiana homeowners insurance.**

LAHI monitors rate filings from the Louisiana Department of Insurance, calculates cumulative impacts, and presents the data in a way that anyone can understand.

## Why This Exists

Louisiana homeowners face some of the highest insurance rates in the nation. Most people see individual rate increases ("+10% this year") but don't realize how they compound over time. LAHI shows the real cumulative impact.

## Tech Stack

- **Frontend:** React 19 + TypeScript
- **Styling:** Tailwind CSS v4
- **Build:** Vite 8
- **Database:** SQLite (better-sqlite3) via Drizzle ORM, one file, no server
- **Charts:** Recharts
- **Runtime:** Node 22 (Bun works for the frontend dev server)
- **Data pipeline:** Playwright scraper + TypeScript ETL in `etl/`, run daily by cron
- **Hosting:** one AWS Lightsail instance, Docker Compose, Caddy for TLS

## Getting Started

### Prerequisites

- Node.js 22+ (Bun optional)
- Nothing else. The database is a SQLite file created on first run.

### Installation

```bash
# Clone the repo
git clone git@gitlab.com:kareemsetl/lahi-frontend.git
cd lahi-frontend

# Install dependencies
bun install

# Set up environment
cp .env.example .env

# Install the scraper's browser (one time)
npx playwright install chromium

# Create the database and load data (scrapes the LDI portal, ~1 minute)
npm run etl

# Start API + frontend dev servers
npm run dev:all
```

Open http://localhost:5173

### Database

The schema lives in `etl/schema.sql` and is applied automatically by both the ETL and the API server. To inspect the data:

```bash
npm run db:studio        # Drizzle Studio
sqlite3 data/lahi.db     # or the sqlite CLI
```

## Scripts

| Command | Description |
|---------|-------------|
| `bun run dev` | Start development server |
| `bun run build` | Build for production |
| `bun run preview` | Preview production build |
| `bun run lint` | Run ESLint |
| `bun run db:generate` | Generate Drizzle migrations |
| `bun run db:push` | Push schema to database |
| `bun run db:studio` | Open Drizzle Studio |

## Project Structure

```
src/
├── components/        # Reusable UI components
│   ├── Layout.tsx     # Shared nav/footer
│   └── RateTrendChart.tsx  # Time series visualization
├── pages/             # Route pages
│   ├── Dashboard.tsx  # Landing page
│   ├── Trends.tsx     # Rate trends analysis
│   ├── Carriers.tsx   # All carriers list
│   └── About.tsx      # Methodology
├── db/                # Database layer
│   ├── schema.ts      # Drizzle schema definitions
│   └── index.ts       # Connection config
├── designs/           # Design references
│   ├── Design4Warm.tsx      # Active design (warm & approachable)
│   └── archive/             # Archived design explorations
└── App.tsx            # Router setup
```

## Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_PATH` | SQLite file | `./data/lahi.db` |
| `LANDING_DIR` | Where downloaded xlsx exports go | `./data/landing` |
| `NODE_ENV` | `production` makes the API also serve `dist/` | `development` |
| `PORT` | API port | `3001` locally, `8080` in Docker |
| `VITE_API_BASE_URL` | Only for a separately hosted frontend | unset |
| `CORS_ALLOWED_ORIGINS` | Optional comma-separated allowlist | unset |

## Deployment

See [SETUP.md](SETUP.md). Short version: one Lightsail box, provisioned and deployed entirely from the CLI with the scripts in `ops/lightsail/`.

## Data Sources

- **SERFF:** [filingaccess.serff.com/sfa/home/LA](https://filingaccess.serff.com/sfa/home/LA)
- **LDI:** [ldi.la.gov](https://ldi.la.gov)
- **NAIC:** [naic.org](https://content.naic.org/cis_consumer_information.htm)

## Design

The UI follows the "Warm & Approachable" design system:
- Light cream background (#faf8f5)
- Warm accents: terracotta (#e67e5a), sage (#3d6b59), gold (#c4a77d)
- DM Sans typography
- Rounded shapes, soft shadows
- Consumer-friendly, not intimidating

## License

Private — not for redistribution.

---

Built to help Louisiana homeowners understand their insurance costs.
