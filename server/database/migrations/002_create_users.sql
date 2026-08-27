-- Migration 002: users
-- Dependency: none (global identity table, no org FK — that's the whole point)

CREATE TABLE IF NOT EXISTS users (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    name          VARCHAR(255) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT        NOT NULL,
    is_active     BOOLEAN     NOT NULL DEFAULT true,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at    TIMESTAMPTZ
);

-- Partial index: only un-deleted (active) users.
CREATE INDEX IF NOT EXISTS idx_users_active
    ON users (id)
    WHERE deleted_at IS NULL;
