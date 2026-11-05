const db = require("../../config/db");

// Find a user by email in the database
async function findUserByEmail(email) {
  const { rows } = await db.query(
    `SELECT id, name, email, password_hash, is_active 
    FROM users 
    WHERE email = $1 AND deleted_at IS null`,
    [email],
  );
  return rows[0] || null;
}

// Get user memberships by user ID
async function getUserMembership(userId) {
  const { rows } = await db.query(
    `SELECT om.organization_id, o.name AS organization_name, o.slug, om.role_id, r.name AS role_name
     FROM organization_members om 
     JOIN organizations o ON om.organization_id = o.id 
     JOIN roles r ON r.id = om.role_id 
     WHERE om.user_id = $1 AND om.deleted_at IS null`,
    [userId],
  );

  return rows;
}

// Check user membership by user ID and organization ID
async function isUserMemberOfOrg(userId, organizationId) {
  const { rows } = await db.query(
    `SELECT 1 FROM organization_members 
    WHERE user_id = $1 AND organization_id = $2 AND is_active = true AND deleted_at IS null`,
    [userId, organizationId],
  );
  return rows.length > 0;
}

// Store a refresh token in the database
async function storeRefreshToken({
  userId,
  orgId,
  tokenHash,
  deviceInfo,
  ipAddress,
  expiresAt,
}) {
  await db.query(
    `INSERT INTO refresh_tokens (user_id, organization_id, token_hash, device_info, ip_address, expires_at) 
    VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, orgId, tokenHash, deviceInfo, ipAddress, expiresAt],
  );
}

// Find a valid refresh token in the database by its hash
async function findValidRefreshToken(tokenHash) {
  const { rows } = await db.query(
    `SELECT user_id, organization_id, expires_at, is_revoked, revoked_at 
    FROM refresh_tokens 
    WHERE token_hash = $1`,
    [tokenHash],
  );
  return rows[0] || null;
}

// Revoke a specific refresh token in the database by its hash
async function revokeRefreshToken(tokenHash) {
  await db.query(
    "UPDATE refresh_tokens SET is_revoked = true, revoked_at = now() WHERE token_hash = $1",
    [tokenHash],
  );
}

// Revoke all refresh tokens for a specific user in the database
async function revokeAllRefreshTokens(userId) {
  await db.query(
    "UPDATE refresh_tokens SET is_revoked = true, revoked_at = now() WHERE user_id = $1",
    [userId],
  );
}

// Get user permissions in an organization by user ID and organization ID
async function getUserPermissionInOrg(userId, orgId) {
  const { rows } = await db.query(
    `SELECT p.key
    FROM organization_members om
    JOIN role_permissions rp ON om.role_id = rp.role_id
    JOIN permissions p ON rp.permission_id = p.id
    WHERE om.user_id = $1 AND om.organization_id = $2 AND om.deleted_at IS null`,
    [userId, orgId],
  );
  return rows.map((r) => r.key);
}

module.exports = {
  findUserByEmail,
  getUserMembership,
  isUserMemberOfOrg,
  storeRefreshToken,
  findValidRefreshToken,
  revokeRefreshToken,
  revokeAllRefreshTokens,
  getUserPermissionInOrg,
  getUserPermissionsInOrg: getUserPermissionInOrg,
};
