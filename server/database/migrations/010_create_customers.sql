-- Migration 010: customers
-- Dependency: organizations, leads, users
-- A converted lead — every customer MUST trace back to exactly one lead.

-- Postgres has no CREATE TYPE IF NOT EXISTS: ignore "already exists" so the file can re-run
DO $$ BEGIN
    CREATE TYPE customer_status AS ENUM ('active', 'inactive', 'churned');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS customers (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    -- NOT NULL UNIQUE: a lead can only convert to a customer once.
    -- RESTRICT: you cannot delete a lead that already has a customer row —
    -- the lead is now a permanent historical record of where this customer came from.
    lead_id         UUID            NOT NULL UNIQUE REFERENCES leads(id) ON DELETE RESTRICT,
    assigned_to     UUID            REFERENCES users(id) ON DELETE SET NULL,
    -- Contact fields intentionally duplicated from leads (snapshotting pattern):
    -- a customer's details evolve independently after conversion. We don't want
    -- edits to the customer record to change the historical lead record.
    first_name      VARCHAR(100)    NOT NULL,
    last_name       VARCHAR(100),
    email           VARCHAR(255),
    phone           VARCHAR(20),
    company_name    VARCHAR(255),
    status          customer_status NOT NULL DEFAULT 'active',
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_customers_org         ON customers (organization_id);
CREATE INDEX IF NOT EXISTS idx_customers_assigned_to ON customers (assigned_to);
