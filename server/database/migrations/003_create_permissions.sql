-- Migration 003: permissions
-- Dependency: none (global fixed table, no FKs)
-- This is a table (not an ENUM) because permissions grow as features are added.
-- An ENUM would need a schema migration every time a new permission is added.

CREATE TABLE IF NOT EXISTS permissions (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    key         VARCHAR(100) NOT NULL UNIQUE,   -- e.g. 'leads.create', 'deals.delete'
    description TEXT,
    module      VARCHAR(50) NOT NULL,           -- e.g. 'leads', 'deals'
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index on module so you can quickly fetch all permissions for a given feature area
CREATE INDEX IF NOT EXISTS idx_permissions_module
    ON permissions (module);
