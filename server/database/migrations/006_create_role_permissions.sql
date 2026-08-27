-- Migration 006: role_permissions
-- Dependency: roles, permissions
-- Many-to-many join: "this role grants these permissions"

CREATE TABLE IF NOT EXISTS role_permissions (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id       UUID        NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID        NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- A role cannot be granted the same permission twice
    UNIQUE (role_id, permission_id)
);

-- These two indexes make permission checks fast:
-- "what permissions does role X have?" (by role_id)
-- "which roles have permission Y?" (by permission_id)
CREATE INDEX IF NOT EXISTS idx_role_permissions_role
    ON role_permissions (role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_permission
    ON role_permissions (permission_id);
