-- Migration 012: activities
-- Dependency: organizations, leads, customers, deals, users
-- Immutable interaction log. Must attach to EXACTLY ONE of lead/customer/deal.

-- Postgres has no CREATE TYPE IF NOT EXISTS: ignore "already exists" so the file can re-run
DO $$ BEGIN
    CREATE TYPE activity_type AS ENUM (
    'call', 'email', 'meeting', 'note_logged', 'status_change'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS activities (
    id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID          NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    lead_id         UUID          REFERENCES leads(id)     ON DELETE CASCADE,
    customer_id     UUID          REFERENCES customers(id) ON DELETE CASCADE,
    deal_id         UUID          REFERENCES deals(id)     ON DELETE CASCADE,
    performed_by    UUID          REFERENCES users(id)     ON DELETE SET NULL,
    type            activity_type NOT NULL,
    description     TEXT          NOT NULL,
    -- occurred_at can differ from created_at: someone may log a call after it happened
    occurred_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
    -- No updated_at, no deleted_at — this is a permanent history log, not editable
);

-- CHECK constraint enforces "exactly one parent" at the database level.
-- This is the strict multi-parent linking pattern — real FK integrity, not a loose
-- polymorphic (related_to_type + related_to_id) approach.
-- Casting to int: NULL::int = 0, NOT NULL::int = 1. Sum must equal 1.
ALTER TABLE activities DROP CONSTRAINT IF EXISTS chk_activities_single_parent;
ALTER TABLE activities ADD CONSTRAINT chk_activities_single_parent
    CHECK (
        (lead_id IS NOT NULL)::int +
        (customer_id IS NOT NULL)::int +
        (deal_id IS NOT NULL)::int = 1
    );

CREATE INDEX IF NOT EXISTS idx_activities_org          ON activities (organization_id);
CREATE INDEX IF NOT EXISTS idx_activities_lead         ON activities (lead_id);
CREATE INDEX IF NOT EXISTS idx_activities_customer     ON activities (customer_id);
CREATE INDEX IF NOT EXISTS idx_activities_deal         ON activities (deal_id);
CREATE INDEX IF NOT EXISTS idx_activities_performed_by ON activities (performed_by);
