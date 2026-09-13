/**
 * LAHI API Server
 * 
 * Provides data endpoints for the frontend dashboard.
 * Connects to the existing lahi_db medallion architecture.
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { db, checkConnection } from './db';
import { analyzeFilingImpact } from './filingImpact';
import { 
  carrierCumulativeMetrics, 
  carrierProductCumulativeMetrics, 
  statewideSummary,
  stgFilings,
  classificationSummary,
} from './db/schema';
import { and, desc, eq, ilike, inArray, not, or, sql, type SQL } from 'drizzle-orm';

const app = express();
const PORT = Number(process.env.PORT || process.env.API_PORT || 3001);
const allowedOrigins = process.env.CORS_ALLOWED_ORIGINS
  ?.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors(
    allowedOrigins?.length
      ? {
          origin(origin, callback) {
            if (!origin || allowedOrigins.includes(origin)) {
              callback(null, true);
              return;
            }

            callback(new Error('Origin not allowed by CORS'));
          },
        }
      : undefined
  )
);
app.use(express.json());

async function getLatestCarrierMetricsDate() {
  const latest = await db
    .select({ asOfDate: carrierCumulativeMetrics.asOfDate })
    .from(carrierCumulativeMetrics)
    .orderBy(desc(carrierCumulativeMetrics.asOfDate))
    .limit(1);

  return latest[0]?.asOfDate ?? null;
}

// Health check
app.get('/api/health', async (_req, res) => {
  const dbOk = await checkConnection();
  res.json({ 
    status: dbOk ? 'healthy' : 'unhealthy',
    database: dbOk ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString()
  });
});

// Get statewide summary (market overview)
app.get('/api/market/summary', async (_req, res) => {
  try {
    const summary = await db
      .select()
      .from(statewideSummary)
      .orderBy(desc(statewideSummary.asOfDate))
      .limit(1);
    
    res.json(summary[0] || null);
  } catch (error) {
    console.error('Error fetching market summary:', error);
    res.status(500).json({ error: 'Failed to fetch market summary' });
  }
});

// Get all carriers (for search/selection)
app.get('/api/carriers', async (req, res) => {
  try {
    const search = req.query.search as string | undefined;
    const limit = parseInt(req.query.limit as string) || 50;
    const latestAsOfDate = await getLatestCarrierMetricsDate();

    if (!latestAsOfDate) {
      return res.json([]);
    }

    const conditions = [eq(carrierCumulativeMetrics.asOfDate, latestAsOfDate)];
    if (search) {
      conditions.push(ilike(carrierCumulativeMetrics.companyName, `%${search}%`));
    }

    const carriers = await db
      .select({
        carrierId: carrierCumulativeMetrics.carrierId,
        companyName: carrierCumulativeMetrics.companyName,
        asOfDate: carrierCumulativeMetrics.asOfDate,
        cumulativeSince2020Pct: carrierCumulativeMetrics.cumulativeSince2020Pct,
        cumulative12moPct: carrierCumulativeMetrics.cumulative12moPct,
        cumulative24moPct: carrierCumulativeMetrics.cumulative24moPct,
        filingCountTotal: carrierCumulativeMetrics.filingCountTotal,
        filingCount12mo: carrierCumulativeMetrics.filingCount12mo,
        filingCount24mo: carrierCumulativeMetrics.filingCount24mo,
        lastFilingDate: carrierCumulativeMetrics.lastFilingDate,
        lastChangePct: carrierCumulativeMetrics.lastChangePct,
        computedAt: carrierCumulativeMetrics.computedAt,
      })
      .from(carrierCumulativeMetrics)
      .where(and(...conditions))
      .orderBy(desc(carrierCumulativeMetrics.cumulativeSince2020Pct))
      .limit(limit);

    res.json(carriers);
  } catch (error) {
    console.error('Error fetching carriers:', error);
    res.status(500).json({ error: 'Failed to fetch carriers' });
  }
});

// Get top carriers by cumulative increase
app.get('/api/carriers/top', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const latestAsOfDate = await getLatestCarrierMetricsDate();

    if (!latestAsOfDate) {
      return res.json([]);
    }

    const carriers = await db
      .select({
        carrierId: carrierCumulativeMetrics.carrierId,
        companyName: carrierCumulativeMetrics.companyName,
        asOfDate: carrierCumulativeMetrics.asOfDate,
        cumulativeSince2020Pct: carrierCumulativeMetrics.cumulativeSince2020Pct,
        cumulative12moPct: carrierCumulativeMetrics.cumulative12moPct,
        cumulative24moPct: carrierCumulativeMetrics.cumulative24moPct,
        filingCountTotal: carrierCumulativeMetrics.filingCountTotal,
        filingCount12mo: carrierCumulativeMetrics.filingCount12mo,
        filingCount24mo: carrierCumulativeMetrics.filingCount24mo,
        lastFilingDate: carrierCumulativeMetrics.lastFilingDate,
        lastChangePct: carrierCumulativeMetrics.lastChangePct,
        computedAt: carrierCumulativeMetrics.computedAt,
      })
      .from(carrierCumulativeMetrics)
      .where(eq(carrierCumulativeMetrics.asOfDate, latestAsOfDate))
      .orderBy(desc(carrierCumulativeMetrics.cumulativeSince2020Pct))
      .limit(limit);

    res.json(carriers);
  } catch (error) {
    console.error('Error fetching top carriers:', error);
    res.status(500).json({ error: 'Failed to fetch top carriers' });
  }
});

// Get carrier comparison data (main endpoint for comparison dashboard)
app.get('/api/carriers/compare', async (req, res) => {
  try {
    const idsParam = req.query.ids as string;
    if (!idsParam) {
      return res.status(400).json({ error: 'ids parameter required (comma-separated carrier IDs)' });
    }

    const carrierIds = Array.from(new Set(idsParam.split(',').map(id => id.trim()).filter(Boolean)));

    if (carrierIds.length === 0) {
      return res.status(400).json({ error: 'No valid carrier IDs provided' });
    }

    if (carrierIds.length > 5) {
      return res.status(400).json({ error: 'Maximum 5 carriers can be compared at once' });
    }

    const latestAsOfDate = await getLatestCarrierMetricsDate();
    if (!latestAsOfDate) {
      return res.json({ carriers: [], marketContext: null, comparedAt: new Date().toISOString() });
    }

    const carriers = await db
      .select()
      .from(carrierCumulativeMetrics)
      .where(and(
        eq(carrierCumulativeMetrics.asOfDate, latestAsOfDate),
        inArray(carrierCumulativeMetrics.carrierId, carrierIds)
      ));

    const productMetrics = await db
      .select()
      .from(carrierProductCumulativeMetrics)
      .where(and(
        eq(carrierProductCumulativeMetrics.asOfDate, latestAsOfDate),
        inArray(carrierProductCumulativeMetrics.carrierId, carrierIds)
      ));

    // Get market summary for context
    const marketSummary = await db
      .select()
      .from(statewideSummary)
      .orderBy(desc(statewideSummary.asOfDate))
      .limit(1);

    const productsByCarrierId = new Map<string, typeof productMetrics>();
    productMetrics.forEach(p => {
      if (p.carrierId) {
        const existing = productsByCarrierId.get(p.carrierId) || [];
        existing.push(p);
        productsByCarrierId.set(p.carrierId, existing);
      }
    });

    const result = {
      carriers: carriers.map(carrier => ({
        ...carrier,
        products: productsByCarrierId.get(carrier.carrierId) || []
      })),
      marketContext: marketSummary[0] || null,
      comparedAt: new Date().toISOString()
    };
    
    res.json(result);
  } catch (error) {
    console.error('Error comparing carriers:', error);
    res.status(500).json({ error: 'Failed to compare carriers' });
  }
});

// Get carrier detail with product breakdown
app.get('/api/carriers/:id', async (req, res) => {
  try {
    const carrierId = req.params.id.trim();

    if (!carrierId) {
      return res.status(400).json({ error: 'Invalid carrier ID' });
    }

    const latestAsOfDate = await getLatestCarrierMetricsDate();
    if (!latestAsOfDate) {
      return res.status(404).json({ error: 'Carrier not found' });
    }

    const carrier = await db
      .select()
      .from(carrierCumulativeMetrics)
      .where(and(
        eq(carrierCumulativeMetrics.carrierId, carrierId),
        eq(carrierCumulativeMetrics.asOfDate, latestAsOfDate)
      ))
      .limit(1);

    if (carrier.length === 0) {
      return res.status(404).json({ error: 'Carrier not found' });
    }

    const products = await db
      .select()
      .from(carrierProductCumulativeMetrics)
      .where(and(
        eq(carrierProductCumulativeMetrics.carrierId, carrierId),
        eq(carrierProductCumulativeMetrics.asOfDate, latestAsOfDate)
      ));

    const latestChangedFiling = await db
      .select({
        lastChangedDate: stgFilings.dateReceived,
        lastChangedPct: sql<string | null>`COALESCE(${stgFilings.finalChangePct}, ${stgFilings.requestedChangePct})`,
      })
      .from(stgFilings)
      .where(and(
        eq(stgFilings.carrierId, carrierId),
        or(
          sql`${stgFilings.finalChangePct} IS NOT NULL AND ${stgFilings.finalChangePct} <> 0`,
          sql`${stgFilings.requestedChangePct} IS NOT NULL AND ${stgFilings.requestedChangePct} <> 0`
        )
      ))
      .orderBy(desc(stgFilings.dateReceived))
      .limit(1);

    res.json({
      ...carrier[0],
      lastChangedDate: latestChangedFiling[0]?.lastChangedDate ?? null,
      lastChangedPct: latestChangedFiling[0]?.lastChangedPct ?? null,
      products
    });
  } catch (error) {
    console.error('Error fetching carrier detail:', error);
    res.status(500).json({ error: 'Failed to fetch carrier detail' });
  }
});

// Get available product lines
app.get('/api/products', async (_req, res) => {
  try {
    const latestAsOfDate = await getLatestCarrierMetricsDate();
    if (!latestAsOfDate) {
      return res.json([]);
    }

    const products = await db
      .selectDistinct({ productLine: carrierProductCumulativeMetrics.productLine })
      .from(carrierProductCumulativeMetrics)
      .where(eq(carrierProductCumulativeMetrics.asOfDate, latestAsOfDate))
      .orderBy(carrierProductCumulativeMetrics.productLine);

    res.json(products.map(p => p.productLine).filter(Boolean));
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Get classification summary
app.get('/api/classifications', async (_req, res) => {
  try {
    const classifications = await db
      .select()
      .from(classificationSummary)
      .orderBy(desc(classificationSummary.filingCount));
    
    res.json(classifications);
  } catch (error) {
    console.error('Error fetching classifications:', error);
    res.status(500).json({ error: 'Failed to fetch classifications' });
  }
});

// Get monthly market trend
app.get('/api/trends/monthly', async (_req, res) => {
  try {
    const trends = await db.execute(sql`
      SELECT
        DATE_TRUNC('month', date_received)::date AS "month",
        'LA'::text AS "state",
        ROUND(AVG(final_change_pct), 2) AS "avgApprovedChangePct",
        COUNT(*)::int AS "filingCount",
        COUNT(DISTINCT company_name)::int AS "carrierCount",
        COUNT(*) FILTER (WHERE final_change_pct > 0)::int AS "increaseCount",
        COUNT(*) FILTER (WHERE final_change_pct < 0)::int AS "decreaseCount",
        COUNT(*) FILTER (WHERE final_change_pct = 0)::int AS "flatCount",
        COUNT(*) FILTER (WHERE final_change_pct IS NULL)::int AS "unknownCount",
        ROUND(
          100.0 * COUNT(*) FILTER (WHERE final_change_pct > 0) /
          NULLIF(COUNT(*) FILTER (WHERE final_change_pct IS NOT NULL), 0),
          1
        ) AS "pctIncreasing"
      FROM silver.stg_filings
      WHERE date_received IS NOT NULL
      GROUP BY DATE_TRUNC('month', date_received)
      ORDER BY "month"
    `);

    res.json(trends.rows);
  } catch (error) {
    console.error('Error fetching monthly trends:', error);
    res.status(500).json({ error: 'Failed to fetch monthly trends' });
  }
});

// Get carrier history (time series)
app.get('/api/carriers/:id/history', async (req, res) => {
  try {
    const carrierId = req.params.id.trim();

    if (!carrierId) {
      return res.status(400).json({ error: 'Invalid carrier ID' });
    }

    const latestAsOfDate = await getLatestCarrierMetricsDate();
    if (!latestAsOfDate) {
      return res.status(404).json({ error: 'Carrier not found' });
    }

    const carrier = await db
      .select({ companyName: carrierCumulativeMetrics.companyName })
      .from(carrierCumulativeMetrics)
      .where(and(
        eq(carrierCumulativeMetrics.carrierId, carrierId),
        eq(carrierCumulativeMetrics.asOfDate, latestAsOfDate)
      ))
      .limit(1);

    if (carrier.length === 0) {
      return res.status(404).json({ error: 'Carrier not found' });
    }

    const companyName = carrier[0].companyName;

    const history = await db.execute(sql`
      WITH filings_with_cumulative AS (
        SELECT
          company_name,
          DATE_TRUNC('month', date_received)::date AS month,
          final_change_pct,
          date_received,
          filing_number,
          (EXP(SUM(LN(1 + COALESCE(final_change_pct, 0) / 100.0))
            OVER (ORDER BY date_received, filing_number)) - 1) * 100 AS running_cumulative
        FROM silver.stg_filings
        WHERE company_name = ${companyName}
          AND product_line = 'Homeowners'
          AND date_received >= DATE '2020-01-01'
          AND date_received IS NOT NULL
      )
      SELECT
        company_name AS "companyName",
        month,
        COUNT(*)::int AS "filingCount",
        ROUND(AVG(final_change_pct) FILTER (WHERE final_change_pct IS NOT NULL), 2) AS "avgChangePct",
        ROUND(MAX(running_cumulative), 2) AS "cumulativePct",
        'LA'::text AS "state"
      FROM filings_with_cumulative
      GROUP BY company_name, month
      ORDER BY month
    `);

    res.json({
      carrierId,
      companyName,
      history: history.rows
    });
  } catch (error) {
    console.error('Error fetching carrier history:', error);
    res.status(500).json({ error: 'Failed to fetch carrier history' });
  }
});

// Get filings (with search, status filter)
app.get('/api/filings', async (req, res) => {
  try {
    const search = req.query.search as string | undefined;
    const status = req.query.status as string | undefined;
    const carrierId = req.query.carrierId as string | undefined;
    const impactType = (req.query.type as string | undefined) || (req.query.impactType as string | undefined);
    const excludedStatuses = ((req.query.excludeStatus as string | undefined) ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    const excludedTypes = ((req.query.excludeType as string | undefined) ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const conditions: SQL[] = [];
    if (carrierId) {
      conditions.push(eq(stgFilings.carrierId, carrierId));
    }
    if (search) {
      const pattern = `%${search}%`;
      const searchCondition = or(
        ilike(stgFilings.companyName, pattern),
        ilike(stgFilings.description, pattern),
        ilike(stgFilings.serffTrackingNumber, pattern),
        ilike(stgFilings.filingNumber, pattern),
        ilike(stgFilings.productLine, pattern)
      );

      if (searchCondition) {
        conditions.push(searchCondition);
      }
    }
    if (status && status !== 'all') {
      conditions.push(ilike(stgFilings.filingStatus, `%${status}%`));
    }
    excludedStatuses.forEach((excludedStatus) => {
      conditions.push(not(ilike(stgFilings.filingStatus, `%${excludedStatus}%`)));
    });

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const baseQuery = db
      .select({
        id: stgFilings.id,
        filingNumber: stgFilings.filingNumber,
        serffTrackingNumber: stgFilings.serffTrackingNumber,
        carrierId: stgFilings.carrierId,
        companyName: stgFilings.companyName,
        companyReference: stgFilings.companyReference,
        state: stgFilings.state,
        lineOfBusiness: stgFilings.lineOfBusiness,
        filingType: stgFilings.filingType,
        filingProvision: stgFilings.filingProvision,
        description: stgFilings.description,
        dateReceived: stgFilings.dateReceived,
        actionDate: stgFilings.actionDate,
        effectiveDateNew: stgFilings.effectiveDateNew,
        effectiveDateRenewal: stgFilings.effectiveDateRenewal,
        requestedChangePct: stgFilings.requestedChangePct,
        finalChangePct: stgFilings.finalChangePct,
        requestedImpactDollars: stgFilings.requestedImpactDollars,
        finalImpactDollars: stgFilings.finalImpactDollars,
        policyholdersAffected: stgFilings.policyholdersAffected,
        filingStatus: stgFilings.filingStatus,
        sourceFile: stgFilings.sourceFile,
        sourceUrl: stgFilings.sourceUrl,
        sourceHash: stgFilings.sourceHash,
        createdAt: stgFilings.createdAt,
        updatedAt: stgFilings.updatedAt,
        productLine: stgFilings.productLine,
      })
      .from(stgFilings)
      .where(whereClause)
      .orderBy(desc(stgFilings.dateReceived));

    let enrichedRows;
    let total;
    let hasMore;

    if (impactType || excludedTypes.length > 0) {
      const allRows = await baseQuery;
      const filteredRows = allRows
        .map((filing) => ({
          ...filing,
          ...analyzeFilingImpact(filing),
        }))
        .filter((filing) => {
          if (impactType && filing.primaryImpactType !== impactType) {
            return false;
          }
          if (excludedTypes.includes(filing.primaryImpactType)) {
            return false;
          }
          return true;
        });

      total = filteredRows.length;
      enrichedRows = filteredRows.slice(offset, offset + limit);
      hasMore = offset + limit < total;
    } else {
      const filings = await baseQuery.limit(limit + 1).offset(offset);
      hasMore = filings.length > limit;
      const pageRows = hasMore ? filings.slice(0, limit) : filings;
      enrichedRows = pageRows.map((filing) => ({
        ...filing,
        ...analyzeFilingImpact(filing),
      }));

      const totalResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(stgFilings)
        .where(whereClause);

      total = Number(totalResult[0]?.count || 0);
    }

    res.json({
      filings: enrichedRows,
      total,
      hasMore,
    });
  } catch (error) {
    console.error('Error fetching filings:', error);
    res.status(500).json({ error: 'Failed to fetch filings' });
  }
});

// Serve built frontend (production)
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.join(__dirname, '..', 'dist');

if (process.env.NODE_ENV === 'production' || process.env.SERVE_STATIC === 'true') {
  const expressStatic = await import('express');
  app.use(expressStatic.default.static(distPath));
  // SPA catch-all — serve index.html for non-API routes
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
  console.log(`📦 Serving frontend from ${distPath}`);
}

// Start server
app.listen(PORT, () => {
  console.log(`🚀 LAHI API Server running on http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health`);
  console.log(`   Carriers: http://localhost:${PORT}/api/carriers`);
  console.log(`   Filings: http://localhost:${PORT}/api/filings`);
});
