#!/usr/bin/env python3
"""
LDI Scraper using Playwright (bypasses Cloudflare)

This replaces cloudscraper for sites with JS challenges.
Install: pip install playwright && playwright install chromium
"""

import asyncio
import os
import sys
from datetime import datetime

async def scrape_ldi_export():
    """
    Use Playwright to:
    1. Load the LDI page (waits for Cloudflare challenge)
    2. Submit the search form
    3. Download the Excel export
    """
    from playwright.async_api import async_playwright
    
    download_dir = os.environ.get("STORAGE_PATH", "/opt/airflow/data/landing")
    os.makedirs(download_dir, exist_ok=True)
    
    async with async_playwright() as p:
        # Launch browser (headless)
        browser = await p.chromium.launch(
            headless=True,
            args=['--no-sandbox', '--disable-dev-shm-usage']
        )
        
        context = await browser.new_context(
            accept_downloads=True,
            viewport={'width': 1280, 'height': 720}
        )
        
        page = await context.new_page()
        
        print("🌐 Loading LDI portal...")
        
        # Navigate and wait for Cloudflare to resolve
        await page.goto(
            "https://pcconsumerratefilingsearch.ldi.la.gov/",
            wait_until="networkidle",
            timeout=60000
        )
        
        # Wait for the page to fully load (Cloudflare challenge should be done)
        await page.wait_for_selector('select[name="SearchedLineOfBusiness"]', timeout=30000)
        print("✅ Page loaded, Cloudflare bypassed")
        
        # Select "Homeowners" from the dropdown
        await page.select_option('select[name="SearchedLineOfBusiness"]', '4 - Homeowners')
        print("📋 Selected: Homeowners")
        
        # Click Search
        await page.click('button[type="submit"], input[type="submit"]')
        await page.wait_for_load_state("networkidle")
        print("🔍 Search submitted")
        
        # Wait for results to load
        await asyncio.sleep(2)
        
        # Click Export to Excel and capture download
        async with page.expect_download() as download_info:
            # Find and click the export button
            export_btn = page.locator('a:has-text("Export"), button:has-text("Export")')
            await export_btn.click()
        
        download = await download_info.value
        
        # Save the file
        today = datetime.now().strftime("%Y-%m-%d")
        filename = f"ldi_homeowners_{today}_full.xlsx"
        filepath = os.path.join(download_dir, filename)
        
        await download.save_as(filepath)
        print(f"💾 Downloaded: {filepath}")
        print(f"   Size: {os.path.getsize(filepath):,} bytes")
        
        await browser.close()
        return filepath


if __name__ == "__main__":
    filepath = asyncio.run(scrape_ldi_export())
    print(f"\n✅ Export saved to: {filepath}")
