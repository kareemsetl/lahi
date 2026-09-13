# Single image for the LAHI web server and the daily ETL.
# The Playwright base image ships Node 22 plus Chromium and its system deps,
# so the ETL can scrape the LDI portal without any extra apt-get.
FROM mcr.microsoft.com/playwright:v1.61.0-noble

WORKDIR /app
ENV NODE_ENV=production \
    PORT=8080 \
    DATABASE_PATH=/app/data/lahi.db \
    LANDING_DIR=/app/data/landing \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

# Install deps first so source edits do not bust the npm cache layer.
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps --include=dev --no-audit --no-fund

COPY . .
RUN npm run build

EXPOSE 8080
CMD ["npm", "run", "start"]
