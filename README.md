# LAHI — Louisiana Home Insurance Tracker

**Track cumulative rate increases for Louisiana homeowners insurance.**

LAHI monitors rate filings from the Louisiana Department of Insurance, calculates cumulative impacts, and presents the data in a way that anyone can understand.

## Why This Exists

Louisiana homeowners face some of the highest insurance rates in the nation. Most people see individual rate increases ("+10% this year") but don't realize how they compound over time. LAHI shows the real cumulative impact.

## Tech Stack

- **Frontend:** React 19 + TypeScript
- **Styling:** Tailwind CSS v4
- **Build:** Vite 8
- **Database:** Drizzle ORM + PostgreSQL (local dev) / Aurora Postgres (prod)
- **Charts:** Recharts
- **Runtime:** Bun

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) (or Node.js 20+)
- PostgreSQL (for local database)

### Installation

```bash
# Clone the repo
git clone git@gitlab.com:kareemsetl/lahi-frontend.git
cd lahi-frontend

# Install dependencies
bun install

# Set up environment
cp .env.example .env
# Edit .env with your local Postgres credentials

# Start dev server
bun run dev
```

Open http://localhost:5173

### Database Setup

```bash
# Generate migrations from schema
bun run db:generate

# Push schema to database
bun run db:push

# Open Drizzle Studio (visual DB browser)
bun run db:studio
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
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/lahi` |
| `NODE_ENV` | Environment (development/production) | `development` |

For production (Aurora Postgres), the connection string changes but the schema stays the same.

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
