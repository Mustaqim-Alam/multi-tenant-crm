const pool = require("../../config/db");

// Everyone in ONE org (tenant isolation: orgId comes from the token).
// Soft-deleted memberships and deleted users are left out.
async function listMembersByOrg(orgId) {
  const { rows } = await pool.query(
    `SELECT om.id          AS membership_id,
            om.is_active,
            om.joined_at,
            u.id           AS user_id,
            u.first_name,
            u.last_name,
            u.email,
            r.id           AS role_id,
            r.name         AS role_name
       FROM organization_members om
       JOIN users u ON u.id = om.user_id AND u.deleted_at IS NULL
       JOIN roles r ON r.id = om.role_id
      WHERE om.organization_id = $1
        AND om.deleted_at IS NULL
      ORDER BY om.joined_at ASC`,
    [orgId],
  );
  return rows;
}

// Invitations still waiting to be accepted (and not yet past their expiry)
async function listPendingInvitesByOrg(orgId) {
  const { rows } = await pool.query(
    `SELECT i.id, i.email, i.expires_at, i.created_at,
            r.id AS role_id, r.name AS role_name
       FROM invitations i
       JOIN roles r ON r.id = i.role_id
      WHERE i.organization_id = $1
        AND i.status = 'pending'
        AND i.expires_at > now()
      ORDER BY i.created_at DESC`,
    [orgId],
  );
  return rows;
}

module.exports = { listMembersByOrg, listPendingInvitesByOrg };
