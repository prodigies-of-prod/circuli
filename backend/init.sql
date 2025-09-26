-- RentHub Database Initialization Script
-- This script runs when the PostgreSQL container starts for the first time

-- Create database if it doesn't exist (handled by POSTGRES_DB env var)
-- Create extensions if needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Set timezone
SET timezone = 'UTC';

-- Create a read-only user for monitoring (optional)
-- CREATE USER renthub_readonly WITH PASSWORD 'readonly_password';
-- GRANT CONNECT ON DATABASE renthub_db TO renthub_readonly;
-- GRANT USAGE ON SCHEMA public TO renthub_readonly;
-- GRANT SELECT ON ALL TABLES IN SCHEMA public TO renthub_readonly;
-- ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO renthub_readonly;

-- Log initialization
\echo 'RentHub database initialized successfully!'
