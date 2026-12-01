#!/usr/bin/env bash
# Refresh the LAHI dataset from this machine and publish it.
#
#   scripts/publish-data.sh            # scrape LDI, run the ETL, publish, redeploy the site
#   scripts/publish-data.sh --no-scrape  # republish the local database as-is
#
# LDI's Cloudflare check blocks GitHub's runners but not home connections, so
# the scrape runs here. Starts from the published database so the detail cache
# and history carry over, publishes to the `data-latest` release, then triggers
# the "Data and site" workflow to rebuild the site from it.
set -euo pipefail

cd "$(dirname "$0")/.."
REPO=kareemsetl/lahi
RELEASE=data-latest

scrape=true
[[ "${1:-}" == "--no-scrape" ]] && scrape=false

mkdir -p data
if [[ -f data/lahi.db ]]; then
  echo "Using local data/lahi.db"
else
  echo "Downloading the published database"
  gh release download "$RELEASE" --repo "$REPO" --pattern lahi.db --dir data
fi

if $scrape; then
  npx playwright install chromium
  npm run etl
fi

npm run export

gh release upload "$RELEASE" public/data/* --repo "$REPO" --clobber
gh release edit "$RELEASE" --repo "$REPO" --notes "$(node -e '
  const m = require("./public/data/meta.json");
  console.log(`Rolling release, refreshed ${m.exportedAt}.\n\n` +
    `${m.counts.filings} homeowners filings from ${m.counts.carriers} carriers, as of ${m.asOfDate}.\n` +
    `Source: ${m.source} (${m.sourceUrl}).\nLicense: ${m.license} (${m.licenseUrl}).`);
')"

gh workflow run data-and-site.yml --repo "$REPO"
echo "Published. The site redeploys in a couple of minutes: https://kareemsetl.github.io/lahi/"
