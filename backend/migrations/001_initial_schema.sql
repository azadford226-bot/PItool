-- Main database schema (for tenant management)
-- This runs on the main database

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Tenants table (main database)
CREATE TABLE IF NOT EXISTS tenants (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    domain VARCHAR(255) UNIQUE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'trial', -- trial, active, suspended, terminated
    db_host VARCHAR(255) NOT NULL,
    db_port INTEGER NOT NULL DEFAULT 5432,
    db_name VARCHAR(255) NOT NULL,
    db_user VARCHAR(255) NOT NULL,
    db_password TEXT NOT NULL,
    encryption_key_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    trial_ends_at TIMESTAMP,
    subscription_plan VARCHAR(50),
    metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_tenants_domain ON tenants(domain);
CREATE INDEX idx_tenants_status ON tenants(status);

-- Tenant provisioning log
CREATE TABLE IF NOT EXISTS tenant_provisioning_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL REFERENCES tenants(id),
    status VARCHAR(50) NOT NULL,
    message TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Function to create tenant database schema
-- This will be called during tenant provisioning
CREATE OR REPLACE FUNCTION create_tenant_schema(tenant_db_name TEXT)
RETURNS VOID AS $$
BEGIN
    -- This function is a template - actual schema creation happens via migration scripts
    -- that run on the tenant database
    RAISE NOTICE 'Tenant schema creation for %', tenant_db_name;
END;
$$ LANGUAGE plpgsql;

