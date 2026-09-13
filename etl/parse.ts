/**
 * LDI XLSX Parser
 *
 * Parses the raw 8-column xlsx export from the LDI portal into structured
 * filing rows matching the silver.stg_filings schema.
 *
 * XLSX columns (combined fields):
 *   Company Name | Date Recieved | Description | Overall % Impact |
 *   Overall $ Impact | # Policy Holders | Effective Dates | Filing Status
 *
 * Parsed into 11 separate fields matching the CSV format the Python DAG expected.
 */

import XLSX from 'xlsx';
import * as crypto from 'crypto';
import * as fs from 'fs';

export interface FilingRow {
  filing_number: string;
  company_name: string;
  date_received: Date | null;
  description: string | null;
  requested_change_pct: number | null;
  final_change_pct: number | null;
  requested_impact_dollars: number | null;
  final_impact_dollars: number | null;
  policyholders_affected: number | null;
  effective_date_new: string | null;
  effective_date_renewal: string | null;
  filing_status: string | null;
  product_line: string;
}

/**
 * Extract product line from filing description.
 * Ported from dag_bronze_to_silver.py:extract_product_line
 */
export function extractProductLine(description: string | null): string {
  if (!description) return 'Other';
  const desc = description.toLowerCase();
  if (desc.includes('mobile') && desc.includes('home')) return 'Mobile Homeowners';
  if (desc.includes('dwelling')) return 'Dwelling';
  if (desc.includes('condo')) return 'Condo';
  if (desc.includes('tenant') || desc.includes('renter')) return 'Renters';
  if (desc.includes('home choice')) return 'Home Choice';
  if (desc.includes('homeowner')) return 'Homeowners';
  return 'Other';
}

/**
 * Parse a percentage field like "Requested: 5.2%\r\nFinal: 4.8%"
 * Returns [requested_pct, final_pct] or [null, null] for N/A.
 */
function parsePctField(value: unknown): [number | null, number | null] {
  if (!value || typeof value !== 'string') return [null, null];
  const text = value.replace(/\r/g, '');
  const lines = text.split('\n');
  let requested: number | null = null;
  let final: number | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.toLowerCase().startsWith('requested:')) {
      const numStr = trimmed.substring('requested:'.length).replace(/%/g, '').trim();
      if (numStr && numStr.toLowerCase() !== 'n/a') {
        const parsed = parseFloat(numStr);
        if (!isNaN(parsed)) requested = parsed;
      }
    } else if (trimmed.toLowerCase().startsWith('final:')) {
      const numStr = trimmed.substring('final:'.length).replace(/%/g, '').trim();
      if (numStr && numStr.toLowerCase() !== 'n/a') {
        const parsed = parseFloat(numStr);
        if (!isNaN(parsed)) final = parsed;
      }
    }
  }
  return [requested, final];
}

/**
 * Parse a dollar field like "Requested:   $0.00\r\nFinal: $1,234.56"
 */
function parseDollarField(value: unknown): [number | null, number | null] {
  if (!value || typeof value !== 'string') return [null, null];
  const text = value.replace(/\r/g, '');
  const lines = text.split('\n');
  let requested: number | null = null;
  let final: number | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.toLowerCase().startsWith('requested:')) {
      const numStr = trimmed.substring('requested:'.length).replace(/[$,]/g, '').trim();
      if (numStr && numStr.toLowerCase() !== 'n/a') {
        const parsed = parseFloat(numStr);
        if (!isNaN(parsed)) requested = parsed;
      }
    } else if (trimmed.toLowerCase().startsWith('final:')) {
      const numStr = trimmed.substring('final:'.length).replace(/[$,]/g, '').trim();
      if (numStr && numStr.toLowerCase() !== 'n/a') {
        const parsed = parseFloat(numStr);
        if (!isNaN(parsed)) final = parsed;
      }
    }
  }
  return [requested, final];
}

/**
 * Parse policyholders field: "N/A" → null, "123" → 123
 */
function parsePolicyholders(value: unknown): number | null {
  if (!value) return null;
  const str = String(value).trim();
  if (!str || str.toLowerCase() === 'n/a') return null;
  const parsed = parseInt(str.replace(/[,]/g, ''), 10);
  return isNaN(parsed) ? null : parsed;
}

/**
 * Parse effective dates field like:
 * "New Business: 02/01/01\r\nRenewal: 02/01/01"
 * Returns [new_date_str, renewal_date_str] in MM/DD/YY format (as-is from source).
 */
function parseEffectiveDates(value: unknown): [string | null, string | null] {
  if (!value || typeof value !== 'string') return [null, null];
  const text = value.replace(/\r/g, '');
  const lines = text.split('\n');
  let newDate: string | null = null;
  let renewalDate: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.toLowerCase().startsWith('new business:')) {
      const dateStr = trimmed.substring('new business:'.length).trim();
      if (dateStr && dateStr.toLowerCase() !== 'n/a') newDate = dateStr;
    } else if (trimmed.toLowerCase().startsWith('renewal:')) {
      const dateStr = trimmed.substring('renewal:'.length).trim();
      if (dateStr && dateStr.toLowerCase() !== 'n/a') renewalDate = dateStr;
    }
  }
  return [newDate, renewalDate];
}

/**
 * Generate a stable synthetic filing key.
 * MD5(company_name|date_received|description)[:16]
 * Ported from dag_bronze_to_silver.py
 */
function generateFilingNumber(
  companyName: string,
  dateReceived: Date | null,
  description: string | null,
): string {
  const timestampPart = dateReceived ? dateReceived.toISOString() : 'unknown-datetime';
  const filingKey = `${companyName}|${timestampPart}|${description || ''}`;
  return crypto.createHash('md5').update(filingKey).digest('hex').substring(0, 16);
}

/**
 * Convert an Excel serial date number to a JS Date.
 * Excel epoch: 1899-12-30 (accounts for the 1900 leap year bug).
 */
function excelSerialToDate(serial: number): Date {
  // Excel serial date: days since 1899-12-30
  const excelEpoch = Date.UTC(1899, 11, 30);
  return new Date(excelEpoch + serial * 86400000);
}

/**
 * Parse a date string in MM/DD/YY format to YYYY-MM-DD.
 * Returns null if parsing fails.
 */
function parseDateMMDDYY(dateStr: string | null): string | null {
  if (!dateStr) return null;
  const match = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!match) return null;
  let [, month, day, year] = match;
  const yearNum = parseInt(year, 10);
  const fullYear = yearNum < 100 ? (yearNum > 50 ? 1900 + yearNum : 2000 + yearNum) : yearNum;
  const monthStr = String(parseInt(month, 10)).padStart(2, '0');
  const dayStr = String(parseInt(day, 10)).padStart(2, '0');
  return `${fullYear}-${monthStr}-${dayStr}`;
}

/**
 * Detect the xlsx export format by examining the header row.
 * - Old format (pre-2026 redesign): Row 0 is the header with 8 columns
 *   ["Company Name", "Date Recieved", "Description", ...]
 * - New format (2026+ redesign): Row 0 is a title ("Homeowners Insurance"),
 *   Row 1 is a disclaimer, Row 2 is the header with 5 columns
 *   ["Company Name", "Overall % Impact", "Policyholders Affected", "Effective Dates", "Filing Number"]
 */
type ExportFormat = 'old' | 'new';

function detectFormat(rows: unknown[][]): ExportFormat {
  if (rows.length === 0) return 'old';
  const firstCell = String(rows[0][0] || '').trim();
  // New format: row 0 is a title like "Homeowners Insurance"
  // Old format: row 0 is the header starting with "Company Name"
  if (firstCell === 'Company Name') return 'old';
  return 'new';
}

/**
 * Find the header row index for a given format.
 */
function getHeaderRowIndex(format: ExportFormat): number {
  return format === 'new' ? 2 : 0;
}

/**
 * Parse the new 5-column format (2026+ LDI site redesign).
 * Columns: Company Name | Overall % Impact | Policyholders Affected | Effective Dates | Filing Number
 *
 * Key differences from old format:
 * - No Date Received column → use "New Business" effective date as proxy
 * - No Description → product_line is always "Homeowners" (we selected it)
 * - No $ Impact, No Filing Status → set to null
 * - Has real numeric Filing Number → use directly instead of MD5 hash
 */
function parseNewFormat(rows: unknown[][], headerIdx: number): FilingRow[] {
  const dataRows = rows.slice(headerIdx + 1);
  const filings: FilingRow[] = [];

  for (const row of dataRows) {
    const [companyNameRaw, pctImpactRaw, policyholdersRaw, effectiveDatesRaw, filingNumberRaw] = row;

    // Company names in the new format can contain multiline cells
    // (e.g., "Progressive Property Insurance Company\r\n  PROGRESSIVE SECURITY INSURANCE COMPANY").
    // Take the first non-empty line only — that's the primary filing company.
    let companyName = '';
    if (companyNameRaw) {
      const raw = String(companyNameRaw).replace(/\r/g, '');
      const firstLine = raw.split('\n').map((l) => l.trim()).find((l) => l.length > 0);
      companyName = firstLine || '';
    }
    if (!companyName) continue;

    const [requestedPct, finalPct] = parsePctField(pctImpactRaw);
    const policyholders = parsePolicyholders(policyholdersRaw);
    const [effDateNewRaw, effDateRenewalRaw] = parseEffectiveDates(effectiveDatesRaw);

    // Use the numeric Filing Number directly (it's a real LDI ID now)
    const filingNumber = filingNumberRaw ? String(filingNumberRaw).trim() : '';

    // No Date Received column — use "New Business" effective date as a proxy.
    // This isn't perfect (effective ≠ received) but it's the best available date
    // and the gold metrics need *some* date for 12mo/24mo/since-2020 calcs.
    const effDateNewStr = parseDateMMDDYY(effDateNewRaw);
    let dateReceived: Date | null = null;
    if (effDateNewStr) {
      const parsed = new Date(effDateNewStr + 'T00:00:00Z');
      if (!isNaN(parsed.getTime())) dateReceived = parsed;
    }

    filings.push({
      filing_number: filingNumber,
      company_name: companyName,
      date_received: dateReceived,
      description: null, // Not available in new format
      requested_change_pct: requestedPct,
      final_change_pct: finalPct,
      requested_impact_dollars: null, // Not available in new format
      final_impact_dollars: null, // Not available in new format
      policyholders_affected: policyholders,
      effective_date_new: effDateNewStr,
      effective_date_renewal: parseDateMMDDYY(effDateRenewalRaw),
      filing_status: null, // Not available in new format
      product_line: 'Homeowners', // We selected Homeowners in the search
    });
  }

  return filings;
}

/**
 * Parse the old 8-column format (pre-2026 LDI site).
 * Columns: Company Name | Date Recieved | Description | Overall % Impact |
 *          Overall $ Impact | # Policy Holders | Effective Dates | Filing Status
 */
function parseOldFormat(rows: unknown[][], headerIdx: number): FilingRow[] {
  const dataRows = rows.slice(headerIdx + 1);
  const filings: FilingRow[] = [];

  for (const row of dataRows) {
    const [
      companyNameRaw,
      dateReceivedRaw,
      descriptionRaw,
      pctImpactRaw,
      dollarImpactRaw,
      policyholdersRaw,
      effectiveDatesRaw,
      filingStatusRaw,
    ] = row;

    const companyName = companyNameRaw ? String(companyNameRaw).trim() : '';
    if (!companyName) continue;

    // Parse date_received — can be Excel serial number or string
    let dateReceived: Date | null = null;
    if (dateReceivedRaw !== null && dateReceivedRaw !== undefined && dateReceivedRaw !== '') {
      if (typeof dateReceivedRaw === 'number') {
        dateReceived = excelSerialToDate(dateReceivedRaw);
      } else {
        const parsed = new Date(String(dateReceivedRaw));
        if (!isNaN(parsed.getTime())) dateReceived = parsed;
      }
    }

    const description = descriptionRaw ? String(descriptionRaw).trim() : null;
    const [requestedPct, finalPct] = parsePctField(pctImpactRaw);
    const [requestedDollars, finalDollars] = parseDollarField(dollarImpactRaw);
    const policyholders = parsePolicyholders(policyholdersRaw);
    const [effDateNewRaw, effDateRenewalRaw] = parseEffectiveDates(effectiveDatesRaw);
    const filingStatus = filingStatusRaw ? String(filingStatusRaw).trim() : null;

    const productLine = extractProductLine(description);
    const filingNumber = generateFilingNumber(companyName, dateReceived, description);

    filings.push({
      filing_number: filingNumber,
      company_name: companyName,
      date_received: dateReceived,
      description,
      requested_change_pct: requestedPct,
      final_change_pct: finalPct,
      requested_impact_dollars: requestedDollars,
      final_impact_dollars: finalDollars,
      policyholders_affected: policyholders,
      effective_date_new: parseDateMMDDYY(effDateNewRaw),
      effective_date_renewal: parseDateMMDDYY(effDateRenewalRaw),
      filing_status: filingStatus,
      product_line: productLine,
    });
  }

  return filings;
}

/**
 * Main: Parse an LDI homeowners xlsx file into FilingRow[].
 * Automatically detects old (8-col) vs new (5-col) export format.
 */
export function parseLdiXlsx(filepath: string): FilingRow[] {
  const wb = XLSX.readFile(filepath, { cellDates: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows: unknown[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });

  if (rows.length < 2) return [];

  const format = detectFormat(rows);
  const headerIdx = getHeaderRowIndex(format);

  console.log(`  Detected format: ${format} (header at row ${headerIdx})`);

  return format === 'new'
    ? parseNewFormat(rows, headerIdx)
    : parseOldFormat(rows, headerIdx);
}
