FROM node:22-bookworm-slim

# Install Chromium dependencies for Playwright
RUN apt-get update && apt-get install -y --no-install-recommends \
    libnss3 libnspr4 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 \
    libdbus-1-3 libxkbcommon0 libatspi2.0-0 libxcomposite1 libxdamage1 \
    libxfixes3 libxrandr2 libgbm1 libasound2 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps

# Install Playwright Chromium
RUN npx playwright install chromium

COPY . .

# Build frontend
RUN npm run build

ENV NODE_ENV=production
ENV PORT=8080
ENV PG_SSL=true
ENV PG_SSL_REJECT_UNAUTHORIZED=false

EXPOSE 8080

# Default: start API + static frontend server
CMD ["npm", "run", "start:api"]
