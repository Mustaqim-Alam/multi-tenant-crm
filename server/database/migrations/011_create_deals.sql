-- Migration 011: deals
-- Dependency: organizations, customers, users
-- An active sale with an existing customer. Deals ONLY attach to customers (not leads).

-- Postgres has no CREATE TYPE IF NOT EXISTS: ignore "already exists" so the file can re-run
DO $$ BEGIN
    CREATE TYPE deal_stage AS ENUM (
    'prospecting', 'proposal_sent', 'negotiation', 'won', 'lost'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS deals (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    -- CASCADE: if a customer is deleted, their deals go with them.
    -- (Unlike leads → customers where RESTRICT is used to preserve conversion history)
    customer_id         UUID        NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    assigned_to         UUID        REFERENCES users(id) ON DELETE SET NULL,
    title               VARCHAR(255) NOT NULL,
    -- NUMERIC(12,2): never FLOAT/REAL for money. Floats have rounding errors.
    -- NUMERIC is exact decimal arithmetic — critical for financial data.
    amount              NUMERIC(12, 2) NOT NULL,
    -- Store currency separately even if only INR is supported today.
    -- Retrofitting currency later means touching every deal row. Cheap to add now.
    currency            VARCHAR(3)  NOT NULL DEFAULT 'INR',
    stage               deal_stage  NOT NULL DEFAULT 'prospecting',
    -- DATE (not TIMESTAMPTZ): a close date is a calendar day, not a specific moment
    expected_close_date DATE,
    actual_close_date   DATE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_deals_org         ON deals (organization_id);
CREATE INDEX IF NOT EXISTS idx_deals_customer    ON deals (customer_id);
CREATE INDEX IF NOT EXISTS idx_deals_assigned_to ON deals (assigned_to);
CREATE INDEX IF NOT EXISTS idx_deals_stage       ON deals (stage);
