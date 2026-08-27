-- Migration 004: roles
-- Dependency: organizations (organization_id FK)

CREATE TABLE IF NOT EXISTS roles (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            VARCHAR(100) NOT NULL,
    description     TEXT,
    -- is_system = true marks auto-created default roles (Owner, Admin, Member).
    -- These are created in app code (not a DB trigger) when an org is first created.
    -- is_system roles cannot be deleted by the org — enforced at the service layer.
    is_system       BOOLEAN     NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ,

    -- No two roles in the same org can share the same name
    UNIQUE (organization_id, name)
);
