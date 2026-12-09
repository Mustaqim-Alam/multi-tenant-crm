-- Migration 002: users
-- Dependency: none (global identity table, no org FK — that's the whole point)

CREATE TABLE IF NOT EXISTS users (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name        VARCHAR(100) NOT NULL CHECK (LENGTH(TRIM(first_name)) > 0),
    middle_name       VARCHAR(100),
    -- Optional, but never an empty/blank string: store NULL instead
    last_name         VARCHAR(100) CHECK (LENGTH(TRIM(last_name)) > 0),
    email             VARCHAR(255) NOT NULL UNIQUE,
    phone             VARCHAR(20),
    profile_photo_url TEXT,
    job_title         VARCHAR(50),
    password_hash     TEXT         NOT NULL,
    email_verified    BOOLEAN      NOT NULL DEFAULT false,
    is_active         BOOLEAN      NOT NULL DEFAULT true,
    last_login_at     TIMESTAMPTZ,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    deleted_at        TIMESTAMPTZ,
    timezone          VARCHAR(100),
    language          VARCHAR(10)
);

-- Partial index: only un-deleted (active) users.
CREATE INDEX IF NOT EXISTS idx_users_active
    ON users (id)
    WHERE deleted_at IS NULL;
