const pool = require("../../config/db");

// Roles of ONE org. orgId always comes from the access token (req.user.orgId),
// never from the request body/query, so one tenant can't read another's roles.
async function listRolesByOrg(orgId) {
  const { rows } = await pool.query(
    `SELECT id, name, description, is_system
       FROM roles
      WHERE organization_id = $1 AND deleted_at IS NULL
      ORDER BY is_system DESC, name ASC`,
    [orgId],
  );
  return rows;
}

module.exports = { listRolesByOrg };
