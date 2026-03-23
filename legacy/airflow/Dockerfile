FROM apache/airflow:2.8.3-python3.11

WORKDIR /opt/airflow

USER root

# System dependencies for Playwright/Chromium
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    python3-dev \
    libpq-dev \
    curl \
    # Playwright Chromium dependencies
    libnss3 \
    libnspr4 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libdbus-1-3 \
    libxkbcommon0 \
    libatspi2.0-0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    libpango-1.0-0 \
    libcairo2 \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Ensure proper permissions
RUN chown -R airflow:0 /opt/airflow && chmod -R 775 /opt/airflow

USER airflow

# Add local bin to PATH
ENV PATH="/home/airflow/.local/bin:$PATH"

# Install uv
RUN pip install --user --no-cache-dir --upgrade pip uv

# Copy dependency files
COPY pyproject.toml ./

# Create venv and install dependencies
RUN uv venv && uv pip install -e .

# Install Playwright and browser (run from venv)
RUN uv pip install playwright && /opt/airflow/.venv/bin/playwright install chromium

# Activate venv
ENV VIRTUAL_ENV="/opt/airflow/.venv"
ENV PATH="/opt/airflow/.venv/bin:$PATH"
ENV PYTHONPATH="/opt/airflow/src:${PYTHONPATH}"

# Copy source code
COPY --chown=airflow:0 src /opt/airflow/src
COPY --chown=airflow:0 dags /opt/airflow/dags
COPY --chown=airflow:0 dag_configs /opt/airflow/dag_configs
COPY --chown=airflow:0 scripts /opt/airflow/scripts

WORKDIR /opt/airflow
