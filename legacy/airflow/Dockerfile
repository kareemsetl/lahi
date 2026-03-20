FROM apache/airflow:2.8.3-python3.11

WORKDIR /opt/airflow

USER root

# System dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    python3-dev \
    libpq-dev \
    curl \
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

# Activate venv
ENV VIRTUAL_ENV="/opt/airflow/.venv"
ENV PATH="/opt/airflow/.venv/bin:$PATH"
ENV PYTHONPATH="/opt/airflow/src:${PYTHONPATH}"

# Copy source code
COPY --chown=airflow:0 src /opt/airflow/src
COPY --chown=airflow:0 dags /opt/airflow/dags
COPY --chown=airflow:0 dag_configs /opt/airflow/dag_configs

WORKDIR /opt/airflow
