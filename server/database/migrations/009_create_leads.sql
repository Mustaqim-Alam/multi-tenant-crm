-- Migration 009: leads
-- Dependency: organizations, users
-- Entry point of the CRM pipeline: Lead → Customer → Deal

-- Postgres has no CREATE TYPE IF NOT EXISTS: ignore "already exists" so the file can re-run
DO $$ BEGIN
    CREATE TYPE lead_status AS ENUM (
    'new', 'contacted', 'qualified', 'unqualified', 'converted', 'lost'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS leads (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    -- SET NULL: if the assigned salesperson's account is deleted, the lead stays
    -- and can be reassigned. Better than CASCADE (losing the lead) or RESTRICT.
    assigned_to     UUID        REFERENCES users(id) ON DELETE SET NULL,
    first_name      VARCHAR(100) NOT NULL,
    last_name       VARCHAR(100),
    email           VARCHAR(255),   -- nullable: a lead might arrive with partial info
    phone           VARCHAR(20),
    company_name    VARCHAR(255),
    -- Plain text (not ENUM): source values vary widely and change often
    source          VARCHAR(100),
    status          lead_status NOT NULL DEFAULT 'new',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_leads_org         ON leads (organization_id);
CREATE INDEX IF NOT EXISTS idx_leads_assigned_to ON leads (assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_status      ON leads (status);
