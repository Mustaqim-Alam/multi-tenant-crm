-- Migration 007: invitations
-- Dependency: organizations, roles, users
-- Stores pending email invitations (invite-only onboarding model)

-- ENUM for the possible states of an invitation
CREATE TYPE IF NOT EXISTS invitation_status AS ENUM ('pending', 'accepted', 'expired', 'revoked');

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
    updated_at      TIMESTAMPTZ       NOT NULL DEFAULT now(),

    -- Includes status in the unique key so a person can be re-invited after their
    -- old invite expires/is revoked — the new row won't collide with the old one.
    UNIQUE (organization_id, email, status)
);

CREATE INDEX IF NOT EXISTS idx_invitations_org   ON invitations (organization_id);
-- token is queried directly when a user clicks the invite link
CREATE INDEX IF NOT EXISTS idx_invitations_token ON invitations (token);
