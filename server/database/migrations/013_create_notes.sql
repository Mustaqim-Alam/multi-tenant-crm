-- Migration 013: notes
-- Dependency: organizations, leads, customers, deals, users
-- Editable user text attached to a lead, customer, or deal.
-- Same "exactly one parent" pattern as activities — but mutable (has updated_at/deleted_at).

CREATE TABLE IF NOT EXISTS notes (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    lead_id         UUID        REFERENCES leads(id)     ON DELETE CASCADE,
    customer_id     UUID        REFERENCES customers(id) ON DELETE CASCADE,
    deal_id         UUID        REFERENCES deals(id)     ON DELETE CASCADE,
    created_by      UUID        REFERENCES users(id)     ON DELETE SET NULL,
    content         TEXT        NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Soft delete: notes can be "deleted" but the row stays for audit purposes
    deleted_at      TIMESTAMPTZ
);

ALTER TABLE notes DROP CONSTRAINT IF EXISTS chk_notes_single_parent;
ALTER TABLE notes ADD CONSTRAINT chk_notes_single_parent
    CHECK (
        (lead_id IS NOT NULL)::int +
        (customer_id IS NOT NULL)::int +
        (deal_id IS NOT NULL)::int = 1
    );

CREATE INDEX IF NOT EXISTS idx_notes_org      ON notes (organization_id);
CREATE INDEX IF NOT EXISTS idx_notes_lead     ON notes (lead_id);
CREATE INDEX IF NOT EXISTS idx_notes_customer ON notes (customer_id);
CREATE INDEX IF NOT EXISTS idx_notes_deal     ON notes (deal_id);
