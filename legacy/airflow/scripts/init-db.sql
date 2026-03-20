-- Create the LAHI target database
CREATE DATABASE lahi_db;

-- Connect to lahi_db and create schema
\c lahi_db;

-- Example: landing schema for raw data
CREATE SCHEMA IF NOT EXISTS landing;
CREATE SCHEMA IF NOT EXISTS staging;
CREATE SCHEMA IF NOT EXISTS warehouse;

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE lahi_db TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA landing TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA staging TO airflow;
GRANT ALL PRIVILEGES ON SCHEMA warehouse TO airflow;
