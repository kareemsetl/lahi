/**
 * LDI Portal Scraper
 *
 * Uses Playwright to:
 * 1. Load the LDI page (waits for Cloudflare challenge to resolve)
 * 2. Select "Homeowners" from the Line of Business dropdown
 * 3. Submit the search form
 * 4. Download the Excel export
 *
 * Ported from scripts/scrape_ldi_playwright.py
 */

import { chromium } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';

const LDI_URL = 'https://pcconsumerratefilingsearch.ldi.la.gov/';

/** HEADLESS=false runs a visible browser (under xvfb in CI); Cloudflare challenges headless more often. */
export const HEADLESS = process.env.HEADLESS !== 'false';

/** BROWSER_CHANNEL=chrome uses installed Google Chrome instead of Playwright's Chromium. */
export const BROWSER_CHANNEL = process.env.BROWSER_CHANNEL || undefined;

/**
 * Headless Chromium advertises "HeadlessChrome" in its user agent, so it gets a
 * desktop Chrome one. A headed browser keeps its own, which matches its platform.
 */
export const USER_AGENT = HEADLESS
  ? 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  : undefined;

export interface ScrapeResult {
  filepath: string;
  rowCount: number;
  fileSize: number;
}

/**
 * Scrape the LDI portal and download the Homeowners xlsx export.
 * @param outputDir Directory to save the downloaded xlsx file
 * @returns ScrapeResult with filepath and basic stats
 */
export async function scrapeLdi(outputDir: string): Promise<ScrapeResult> {
  fs.mkdirSync(outputDir, { recursive: true });

  const browser = await chromium.launch({
    headless: HEADLESS,
    channel: BROWSER_CHANNEL,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-blink-features=AutomationControlled'],
  });

  try {
    const context = await browser.newContext({
      acceptDownloads: true,
      viewport: { width: 1280, height: 720 },
      userAgent: USER_AGENT,
    });

    const page = await context.newPage();

    console.log('🌐 Loading LDI portal...');
    await page.goto(LDI_URL, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });

    // Wait for the Line of Business dropdown (page fully loaded). If it never
    // shows up we are usually stuck on a Cloudflare challenge; record what we got.
    try {
      await page.waitForSelector('select#LineOfBusiness', { timeout: 60000 });
    } catch (err) {
      const shot = path.join(outputDir, 'scrape-failure.png');
      await page.screenshot({ path: shot, fullPage: true }).catch(() => undefined);
      const body = (await page.innerText('body').catch(() => '')).replace(/\s+/g, ' ').slice(0, 500);
      console.error(`❌ LDI form never appeared. Title: "${await page.title()}"`);
      console.error(`   Page text: ${body}`);
      console.error(`   Screenshot: ${shot}`);
      throw err;
    }
    console.log('✅ Page loaded');

    // Select "Homeowners" from the dropdown
    await page.selectOption('select#LineOfBusiness', '4 - Homeowners');
    console.log('📋 Selected: Homeowners');

    // Click Search button (the one in the search form, not any DataTable one)
    await page.click('button:has-text("Search")');
    console.log('🔍 Search submitted, waiting for results...');

    // Wait for the DataTable to re-render with filtered results
    // The Export to Excel button is part of the DataTable toolbar
    await page.waitForSelector('button:has-text("Export to Excel")', { timeout: 30000 });
    await page.waitForTimeout(2000); // Let the table fully populate
    console.log('✅ Results loaded');

    // Click Export to Excel and capture download
    console.log('📥 Clicking Export to Excel...');

    const downloadPromise = page.waitForEvent('download', { timeout: 60000 });
    await page.click('button:has-text("Export to Excel")');

    const download = await downloadPromise;

    // Save the file
    const today = new Date().toISOString().split('T')[0];
    const filename = `ldi_homeowners_${today}.xlsx`;
    const filepath = path.join(outputDir, filename);

    await download.saveAs(filepath);
    const fileSize = fs.statSync(filepath).size;

    console.log(`💾 Downloaded: ${filepath}`);
    console.log(`   Size: ${fileSize.toLocaleString()} bytes`);

    await context.close();

    return {
      filepath,
      rowCount: 0, // Will be filled by parser
      fileSize,
    };
  } finally {
    await browser.close();
  }
}
