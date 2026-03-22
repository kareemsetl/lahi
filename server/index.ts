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
import { 
  carrierCumulativeMetrics, 
  carrierProductCumulativeMetrics, 
  statewideSummary,
  stgCarriers 
} from './db/schema';
import { desc, eq, inArray, ilike, sql } from 'drizzle-orm';

const app = express();
const PORT = process.env.API_PORT || 3001;

app.use(cors());
app.use(express.json());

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
    
    let query = db
      .select({
        carrierId: carrierCumulativeMetrics.carrierId,
        companyName: carrierCumulativeMetrics.companyName,
        cumulativeSince2020Pct: carrierCumulativeMetrics.cumulativeSince2020Pct,
        cumulative12moPct: carrierCumulativeMetrics.cumulative12moPct,
        filingCountTotal: carrierCumulativeMetrics.filingCountTotal,
        lastFilingDate: carrierCumulativeMetrics.lastFilingDate,
        lastChangePct: carrierCumulativeMetrics.lastChangePct,
      })
      .from(carrierCumulativeMetrics)
      .orderBy(desc(carrierCumulativeMetrics.cumulativeSince2020Pct))
      .limit(limit);

    const carriers = await query;
    
    // Filter by search if provided (done in JS for simplicity with aggregation)
    const filtered = search 
      ? carriers.filter(c => c.companyName.toLowerCase().includes(search.toLowerCase()))
      : carriers;
    
    // Dedupe by company name (take first occurrence which has highest cumulative)
    const seen = new Set<string>();
    const deduped = filtered.filter(c => {
      const key = c.companyName.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    
    res.json(deduped);
  } catch (error) {
    console.error('Error fetching carriers:', error);
    res.status(500).json({ error: 'Failed to fetch carriers' });
  }
});

// Get top carriers by cumulative increase
app.get('/api/carriers/top', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    
    const carriers = await db
      .select({
        carrierId: carrierCumulativeMetrics.carrierId,
        companyName: carrierCumulativeMetrics.companyName,
        cumulativeSince2020Pct: carrierCumulativeMetrics.cumulativeSince2020Pct,
        cumulative12moPct: carrierCumulativeMetrics.cumulative12moPct,
        cumulative24moPct: carrierCumulativeMetrics.cumulative24moPct,
        filingCountTotal: carrierCumulativeMetrics.filingCountTotal,
        filingCount12mo: carrierCumulativeMetrics.filingCount12mo,
        lastFilingDate: carrierCumulativeMetrics.lastFilingDate,
        lastChangePct: carrierCumulativeMetrics.lastChangePct,
      })
      .from(carrierCumulativeMetrics)
      .orderBy(desc(carrierCumulativeMetrics.cumulativeSince2020Pct))
      .limit(limit * 2); // Get extra to handle deduplication
    
    // Dedupe by company name
    const seen = new Set<string>();
    const deduped = carriers.filter(c => {
      const key = c.companyName.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, limit);
    
    res.json(deduped);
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
    
    const carrierIds = idsParam.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
    
    if (carrierIds.length === 0) {
      return res.status(400).json({ error: 'No valid carrier IDs provided' });
    }
    
    if (carrierIds.length > 5) {
      return res.status(400).json({ error: 'Maximum 5 carriers can be compared at once' });
    }
    
    // Get carrier metrics
    const carriers = await db
      .select()
      .from(carrierCumulativeMetrics)
      .where(inArray(carrierCumulativeMetrics.carrierId, carrierIds));
    
    // Get product-level breakdown for each carrier
    const productMetrics = await db
      .select()
      .from(carrierProductCumulativeMetrics)
      .where(inArray(carrierProductCumulativeMetrics.carrierId, carrierIds));
    
    // Get market summary for context
    const marketSummary = await db
      .select()
      .from(statewideSummary)
      .orderBy(desc(statewideSummary.asOfDate))
      .limit(1);
    
    // Dedupe carriers by ID (take latest)
    const carrierMap = new Map<number, typeof carriers[0]>();
    carriers.forEach(c => {
      if (c.carrierId && !carrierMap.has(c.carrierId)) {
        carrierMap.set(c.carrierId, c);
      }
    });
    
    // Group product metrics by carrier
    const productsByCarrier = new Map<number, typeof productMetrics>();
    productMetrics.forEach(p => {
      if (p.carrierId) {
        const existing = productsByCarrier.get(p.carrierId) || [];
        existing.push(p);
        productsByCarrier.set(p.carrierId, existing);
      }
    });
    
    const result = {
      carriers: Array.from(carrierMap.values()).map(carrier => ({
        ...carrier,
        products: productsByCarrier.get(carrier.carrierId!) || []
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
    const carrierId = parseInt(req.params.id);
    
    if (isNaN(carrierId)) {
      return res.status(400).json({ error: 'Invalid carrier ID' });
    }
    
    // Get carrier metrics
    const carrier = await db
      .select()
      .from(carrierCumulativeMetrics)
      .where(eq(carrierCumulativeMetrics.carrierId, carrierId))
      .limit(1);
    
    if (carrier.length === 0) {
      return res.status(404).json({ error: 'Carrier not found' });
    }
    
    // Get product-level breakdown
    const products = await db
      .select()
      .from(carrierProductCumulativeMetrics)
      .where(eq(carrierProductCumulativeMetrics.carrierId, carrierId));
    
    res.json({
      ...carrier[0],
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
    const products = await db
      .selectDistinct({ productLine: carrierProductCumulativeMetrics.productLine })
      .from(carrierProductCumulativeMetrics)
      .orderBy(carrierProductCumulativeMetrics.productLine);
    
    res.json(products.map(p => p.productLine).filter(Boolean));
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 LAHI API Server running on http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health`);
  console.log(`   Carriers: http://localhost:${PORT}/api/carriers`);
});
