const pool = require("../../config/db");

// ------------- Sending an invitation -----------------

// Marks this email's overdue pending invites as expired, so a fresh invite can be created
async function expireStalePendingInvites(orgId, email) {
  await pool.query(
    `UPDATE invitations
        SET status = 'expired', updated_at = now()
      WHERE organization_id = $1 AND email = $2
        AND status = 'pending' AND expires_at < now()`,
    [orgId, email],
  );
}

async function isEmailMemberOfOrg(orgId, email) {
  const { rows } = await pool.query(
    `SELECT 1
       FROM organization_members om
       JOIN users u ON u.id = om.user_id
      WHERE om.organization_id = $1 AND u.email = $2
        AND om.deleted_at IS NULL`,
    [orgId, email],
  );
  return rows.length > 0;
}

async function findActiveRoleInOrg(roleId, orgId) {
  const { rows } = await pool.query(
    `SELECT id, name
       FROM roles
      WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
    [roleId, orgId],
  );
  return rows[0] || null;
}

// How many permissions the role grants that are NOT in allowedKeys
async function countRolePermissionsOutside(roleId, allowedKeys) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS extra
       FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
      WHERE rp.role_id = $1 AND p.key <> ALL($2::text[])`,
    [roleId, allowedKeys],
  );
  return rows[0].extra;
}

async function createInvitation({
  orgId,
  email,
  roleId,
  invitedBy,
  tokenHash,
  expiresAt,
}) {
  const { rows } = await pool.query(
    `INSERT INTO invitations
        (organization_id, email, role_id, invited_by, token, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, role_id, email, status, expires_at, created_at`,
    [orgId, email, roleId, invitedBy, tokenHash, expiresAt],
  );
  return rows[0];
}

// ------------- Accepting an invitation -----------------

/**
 * Looks up an invitation by the SHA-256 hash of its link token, with its org and role names.
 * Pass the transaction `client` and lock: true when you are about to accept it:
 * FOR UPDATE stops two parallel requests from accepting the same invitation twice.
 */
async function findInvitationByTokenHash(
  tokenHash,
  { client = pool, lock = false } = {},
) {
  const { rows } = await client.query(
    `SELECT i.id, i.organization_id, i.email, i.role_id, i.status, i.expires_at,
            o.name AS org_name, r.name AS role_name
       FROM invitations i
       JOIN organizations o ON o.id = i.organization_id AND o.is_active = true
       JOIN roles r ON r.id = i.role_id AND r.deleted_at IS NULL
      WHERE i.token = $1
      ${lock ? "FOR UPDATE OF i" : ""}`,
    [tokenHash],
  );
  return rows[0] || null;
}

async function getUserEmailById(userId) {
  const { rows } = await pool.query(
    `SELECT email FROM users
      WHERE id = $1 AND is_active = true AND deleted_at IS NULL`,
    [userId],
  );
  return rows[0]?.email ?? null;
}

/**
 * Adds the user to the org, or revives a membership that was soft-deleted.
 * Returns false when the user already has a live membership (nothing changed).
 */
async function upsertMember(client, { orgId, userId, roleId }) {
  const { rows } = await client.query(
    `INSERT INTO organization_members (organization_id, user_id, role_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (organization_id, user_id) DO UPDATE
        SET role_id    = EXCLUDED.role_id,
            is_active  = true,
            deleted_at = NULL,
            joined_at  = now(),
            updated_at = now()
      WHERE organization_members.deleted_at IS NOT NULL
     RETURNING id`,
    [orgId, userId, roleId],
  );
  return rows.length > 0;
}

async function markAccepted(client, invitationId) {
  await client.query(
    `UPDATE invitations
        SET status = 'accepted', accepted_at = now(), updated_at = now()
      WHERE id = $1`,
    [invitationId],
  );
}

module.exports = {
  expireStalePendingInvites,
  isEmailMemberOfOrg,
  findActiveRoleInOrg,
  countRolePermissionsOutside,
  createInvitation,
  findInvitationByTokenHash,
  getUserEmailById,
  upsertMember,
  markAccepted,
};
