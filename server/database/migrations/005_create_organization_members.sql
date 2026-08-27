-- Migration 005: organization_members
-- Dependency: organizations, users, roles
-- This is the join table that makes multi-tenancy real:
-- "user X is a member of org Y with role Z"

CREATE TABLE IF NOT EXISTS organization_members (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- RESTRICT (not CASCADE): you cannot delete a role while people still hold it.
    -- Forces an explicit role reassignment first — prevents silently stripping access.
    role_id         UUID        NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    is_active       BOOLEAN     NOT NULL DEFAULT true,
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ,

    -- One person can only hold one membership row per org.
    -- To change their role, UPDATE this row — don't insert a second one.
    UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user ON organization_members (user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org  ON organization_members (organization_id);
CREATE INDEX IF NOT EXISTS idx_org_members_role ON organization_members (role_id);
