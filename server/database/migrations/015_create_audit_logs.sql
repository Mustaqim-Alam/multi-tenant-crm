-- Migration 015: audit_logs
-- Dependency: organizations, users (both SET NULL — log outlives its subjects)
-- Write-once security log. Intentionally breaks several conventions used elsewhere.

CREATE TABLE IF NOT EXISTS audit_logs (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    -- SET NULL (not CASCADE): the audit trail must survive even if the org is deleted.
    -- Losing the org should not erase the security log of what happened in it.
    organization_id UUID        REFERENCES organizations(id) ON DELETE SET NULL,
    performed_by    UUID        REFERENCES users(id) ON DELETE SET NULL,
    action          VARCHAR(100) NOT NULL,   -- e.g. 'role.deleted', 'member.removed'
    entity_type     VARCHAR(50)  NOT NULL,   -- e.g. 'role', 'user', 'deal'
    -- No FK on entity_id — it can point to any table in the system.
    -- A real FK would require dozens of nullable columns (one per table).
    -- Acceptable tradeoff: this is a write-once, rarely-joined log table.
    entity_id       UUID,
    old_values      JSONB,  -- state before the action (for change tracking)
    new_values      JSONB,  -- state after the action
    ip_address      INET,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
    -- No updated_at, no deleted_at — audit logs must NEVER be editable or deletable,
    -- even by admins, or they stop being a trustworthy security record.
    -- In production, the app's DB user should have INSERT-only access on this table.
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_org          ON audit_logs (organization_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_performed_by ON audit_logs (performed_by);
-- Composite index for "show me all audit events for this specific deal/user/role"
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
    ON audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at   ON audit_logs (created_at);
