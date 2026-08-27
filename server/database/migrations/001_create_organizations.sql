-- Migration 001: organizations
-- Dependency: none (root table — everything else traces back to this)

CREATE TABLE IF NOT EXISTS organizations (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(255) NOT NULL,
    slug        VARCHAR(100) NOT NULL UNIQUE,
    email       VARCHAR(255) NOT NULL UNIQUE,
    is_active   BOOLEAN     NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at  TIMESTAMPTZ
);

-- Partial index: only un-deleted orgs. Makes "find active org by id" fast.
CREATE INDEX IF NOT EXISTS idx_organizations_active
    ON organizations (id)
    WHERE deleted_at IS NULL;
