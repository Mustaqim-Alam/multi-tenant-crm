-- Migration 007: invitations
-- Dependency: organizations, roles, users
-- Stores pending email invitations (invite-only onboarding model)

-- ENUM for the possible states of an invitation
-- Postgres has no CREATE TYPE IF NOT EXISTS: ignore "already exists" so the file can re-run
DO $$ BEGIN
    CREATE TYPE invitation_status AS ENUM ('pending', 'accepted', 'expired', 'revoked');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS invitations (
    id              UUID              PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID              NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email           VARCHAR(255)      NOT NULL,
    -- RESTRICT: can't delete a role while an invitation is still pending for it
    role_id         UUID              NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    -- SET NULL: if the inviter's account is deleted, the invitation record stays (history)
    invited_by      UUID              REFERENCES users(id) ON DELETE SET NULL,
    -- Random secret that goes in the invite link URL — never the invitation row's id
    token           TEXT              NOT NULL UNIQUE,
    status          invitation_status NOT NULL DEFAULT 'pending',
    expires_at      TIMESTAMPTZ       NOT NULL,
    accepted_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ       NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ       NOT NULL DEFAULT now()
);

-- At most ONE pending invitation per email per org. A partial index (not a
-- UNIQUE (organization_id, email, status) constraint) so any number of old
-- accepted / expired / revoked rows can pile up as history for the same email.
CREATE UNIQUE INDEX IF NOT EXISTS uq_invitations_one_pending
    ON invitations (organization_id, email)
    WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_invitations_org ON invitations (organization_id);
-- (token lookups use the index behind token's UNIQUE constraint)
