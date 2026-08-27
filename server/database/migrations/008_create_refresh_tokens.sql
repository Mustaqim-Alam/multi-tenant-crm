-- Migration 008: refresh_tokens
-- Dependency: users, organizations
-- Represents an active login session. One row = one logged-in device/browser.

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- Which org context this session is active in (nullable: unset right after
    -- registration, before the user has picked or created an org)
    organization_id UUID        REFERENCES organizations(id) ON DELETE CASCADE,
    -- NEVER store the raw token — only the SHA-256 hash.
    -- If this DB is breached, hashes alone can't hijack sessions.
    token_hash      TEXT        NOT NULL UNIQUE,
    device_info     TEXT,       -- e.g. "Chrome 120 / macOS"
    ip_address      INET,       -- PostgreSQL's native IP type (handles IPv4 + IPv6)
    is_revoked      BOOLEAN     NOT NULL DEFAULT false,
    expires_at      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Recorded when logout is called — keeps session history for audit purposes
    revoked_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user
    ON refresh_tokens (user_id);
-- This is the lookup path for every token validation: hash → row
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token_hash
    ON refresh_tokens (token_hash);
