const db = require("../../config/db");

// Create a new user in the database with the provided details and return the created user
async function createUser(
  client,
  { firstName, lastName, email, passwordHash },
) {
  const { rows } = await client.query(
    `INSERT INTO users (first_name, last_name, email, password_hash)
    VALUES($1, $2, $3, $4)
    RETURNING id, first_name, last_name, email
    `,
    [firstName, lastName || null, email, passwordHash],
  );

  return rows[0];
}

// Check if a given organization slug already exists in the database
async function slugExists(client, slug) {
  const { rows } = await client.query(
    `SELECT 1 FROM organizations WHERE slug = $1`,
    [slug],
  );
  // Return true if the slug exists, false otherwise
  return rows.length > 0;
}

// create a new organization in the database and return the created organization
async function createOrganization(client, { name, slug, email }) {
  const { rows } = await client.query(
    `INSERT INTO organizations (name, slug, email)
    VALUES ($1, $2, $3)
    RETURNING id, name, slug`,
    [name, slug, email],
  );

  return rows[0];
}

// create a new role in the database for a specific organization and return the created role
async function createSystemRole(client, { name, orgId, description }) {
  const { rows } = await client.query(
    `INSERT INTO roles (name, organization_id, description, is_system)
    VALUES ($1, $2, $3, $4)
    RETURNING id
    `,
    [name, orgId, description, true],
  );

  return rows[0];
}

// One set-based query each (no JS loop): copies matching permission rows
// into role_permissions in a single round trip.

async function grantAllPermissions(client, roleId) {
  const actualRoleId = typeof roleId === "object" ? roleId.id : roleId;
  await client.query(
    `INSERT INTO role_permissions (role_id, permission_id)
     SELECT $1, id FROM permissions`,
    [actualRoleId],
  );
}

async function grantAllPermissionsExcept(client, roleId, excludedKeys) {
  const actualRoleId = typeof roleId === "object" ? roleId.id : roleId;
  await client.query(
    `INSERT INTO role_permissions (role_id, permission_id)
     SELECT $1, id FROM permissions
     WHERE key <> ALL($2::text[])`, // Use ALL operator to exclude specific keys
    [actualRoleId, excludedKeys],
  );
}

async function grantPermissionsByKeys(client, roleId, keys) {
  const actualRoleId = typeof roleId === "object" ? roleId.id : roleId;
  await client.query(
    `INSERT INTO role_permissions (role_id, permission_id)
     SELECT $1, id FROM permissions
     WHERE key = ANY($2::text[])`,
    [actualRoleId, keys],
  );
}

async function addMember(client, { orgId, userId, roleId }) {
  const actualRoleId = typeof roleId === "object" ? roleId.id : roleId;
  await client.query(
    `INSERT INTO organization_members (organization_id, user_id, role_id)
     VALUES ($1, $2, $3)`,
    [orgId, userId, actualRoleId],
  );
}

// Find a user by email in the database
async function findUserByEmail(email) {
  const { rows } = await db.query(
    `SELECT id,  email, password_hash,  is_active 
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

// True when the user has a live, active membership in an active org and the
// user account itself is active (the same rules getMeContext applies)
async function isUserMemberOfOrg(userId, organizationId) {
  const { rows } = await db.query(
    `SELECT 1
       FROM organization_members om
       JOIN users u ON u.id = om.user_id
        AND u.is_active = true AND u.deleted_at IS NULL
       JOIN organizations o ON o.id = om.organization_id
        AND o.is_active = true
      WHERE om.user_id = $1 AND om.organization_id = $2
        AND om.is_active = true AND om.deleted_at IS NULL`,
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

// Find a refresh token row by its hash (revoked or not; the caller decides)
async function findRefreshToken(tokenHash) {
  const { rows } = await db.query(
    `SELECT user_id, organization_id, expires_at, is_revoked, revoked_at
       FROM refresh_tokens
      WHERE token_hash = $1`,
    [tokenHash],
  );
  return rows[0] || null;
}

// Revokes the token only if it is still live, in one atomic statement.
// Returns false when another request already used it, so the same refresh
// token can never be exchanged twice, even by two parallel requests.
async function consumeRefreshToken(tokenHash) {
  const { rowCount } = await db.query(
    `UPDATE refresh_tokens
        SET is_revoked = true, revoked_at = now()
      WHERE token_hash = $1 AND is_revoked = false`,
    [tokenHash],
  );
  return rowCount > 0;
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
    `UPDATE refresh_tokens SET is_revoked = true, revoked_at = now()
      WHERE user_id = $1 AND is_revoked = false`,
    [userId],
  );
}

// Get user permissions in an organization by user ID and organization ID.
// Returns [] for a deactivated user, membership, role or org, so authorize()
// denies them at once instead of waiting for their access token to expire.
async function getUserPermissionInOrg(userId, orgId) {
  const { rows } = await db.query(
    `SELECT p.key
       FROM organization_members om
       JOIN users u ON u.id = om.user_id
        AND u.is_active = true AND u.deleted_at IS NULL
       JOIN organizations o ON o.id = om.organization_id
        AND o.is_active = true
       JOIN roles r ON r.id = om.role_id AND r.deleted_at IS NULL
       JOIN role_permissions rp ON rp.role_id = om.role_id
       JOIN permissions p ON p.id = rp.permission_id
      WHERE om.user_id = $1 AND om.organization_id = $2
        AND om.is_active = true AND om.deleted_at IS NULL`,
    [userId, orgId],
  );
  return rows.map((r) => r.key);
}

async function getMeContext(userId, orgId) {
  const { rows } = await db.query(
    `SELECT u.id AS user_id, u.first_name, u.last_name, u.email, 
            o.id AS org_id, o.name AS org_name, o.slug AS org_slug,
            r.name AS role_name
     FROM organization_members om
     JOIN users u ON u.id = om.user_id 
      AND u.deleted_at IS NULL AND u.is_active = true
     JOIN organizations o ON o.id = om.organization_id
      AND o.is_active = true
     JOIN roles r ON r.id = om.role_id
      AND r.deleted_at IS NULL
     WHERE om.user_id = $1 AND om.organization_id = $2
       AND om.is_active = true AND om.deleted_at IS NULL`,
    [userId, orgId],
  );
  return rows[0] || null;
}

module.exports = {
  createUser,
  slugExists,
  createOrganization,
  createSystemRole,
  grantAllPermissions,
  grantAllPermissionsExcept,
  grantPermissionsByKeys,
  addMember,
  findUserByEmail,
  getUserMembership,
  isUserMemberOfOrg,
  storeRefreshToken,
  findRefreshToken,
  consumeRefreshToken,
  revokeRefreshToken,
  revokeAllRefreshTokens,
  getUserPermissionInOrg,
  getUserPermissionsInOrg: getUserPermissionInOrg,
  getMeContext,
};
