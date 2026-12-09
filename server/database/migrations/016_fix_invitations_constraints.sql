-- Migration 016: fix invitations constraints on databases created before 007 was corrected
-- Dependency: invitations
--
-- 1. UNIQUE (organization_id, email, status) allowed only ONE expired / accepted /
--    revoked row per email per org, so a second expiry or a re-invite after a
--    member left failed with a unique violation. Replace it with "at most one
--    PENDING invitation per email per org".
-- 2. invited_by is ON DELETE SET NULL, so it must be nullable, otherwise deleting
--    a user who once sent an invitation fails.
-- 3. idx_invitations_token duplicated the index behind token's UNIQUE constraint.
--
-- Every statement is safe to re-run, and a no-op on a database built from the
-- corrected 007.

ALTER TABLE invitations
    DROP CONSTRAINT IF EXISTS invitations_organization_id_email_status_key;

CREATE UNIQUE INDEX IF NOT EXISTS uq_invitations_one_pending
    ON invitations (organization_id, email)
    WHERE status = 'pending';

ALTER TABLE invitations ALTER COLUMN invited_by DROP NOT NULL;

DROP INDEX IF EXISTS idx_invitations_token;
