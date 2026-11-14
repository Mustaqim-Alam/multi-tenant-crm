const authRepository = require("./auth.repository");
const {
  comparePassword,
  hashToken,
  generateRandomToken,
} = require("../../lib/hash");
const { signAccessToken } = require("../../lib/jwt");
const AppError = require("../../utils/AppError");
const crypto = require("crypto");
const env = require("../../config/env");



// Login function that authenticates a user and issues a session or prompts for organization selection if multiple memberships exist.
async function login({ email, password, deviceInfo, ipAddress }) {
  const user = await authRepository.findUserByEmail(email);
  if (!user || !user.is_active) {
    throw new AppError("INVALID_CREDENTIALS", 401);
  }

  const passwordMatch = await comparePassword(password, user.password_hash);
  if (!passwordMatch) {
    throw new AppError("INVALID_CREDENTIALS", 401); // Giving same error message for both invalid email and password to avoid revealing which one is incorrect.
  }

  // Fetch user memberships
  const memberships = await authRepository.getUserMembership(user.id);
  if (memberships.length === 0) {
    throw new AppError("USER_NOT_MEMBER_OF_ANY_ORGANIZATION", 403);
  }

  // If the user has only one membership, we issue a session directly.
  if (memberships.length === 1) {
    const orgId = memberships[0].organization_id;
    const session = await issueSession({
      userId: user.id,
      orgId,
      deviceInfo,
      ipAddress,
    });

    return {
      requireOrgSelection: false,
      userId: user.id,
      organizationId: orgId,
      ...session,
    };
  }

  // If the user has multiple memberships, we return the list of organizations for selection.
  return {
    requireOrgSelection: true,
    userId: user.id,
    organizations: memberships.map((membership) => ({
      id: membership.organization_id,
      name: membership.organization_name,
      slug: membership.slug,
      role: membership.role_name,
    })),
  };
}

// Issues a session after the user selects an organization (when belonging to multiple orgs)
async function selectOrganization({
  userId,
  organizationId,
  deviceInfo,
  ipAddress,
}) {
  const isMember = await authRepository.isUserMemberOfOrg(
    userId,
    organizationId,
  );
  if (!isMember) {
    throw new AppError("USER_NOT_MEMBER_OF_ORGANIZATION", 403);
  }

  const session = await issueSession({
    userId,
    orgId: organizationId,
    deviceInfo,
    ipAddress,
  });

  return {
    organizationId,
    ...session,
  };
}

// Helper to issue access token and store hashed refresh token in the DB
async function issueSession({ userId, orgId, deviceInfo, ipAddress }) {
  const accessToken = signAccessToken({ userId, orgId });

  const rawRefreshToken = generateRandomToken();
  const tokenHash = hashToken(rawRefreshToken);

  // Set expiration date for the refresh token
  const refreshDays = parseInt(env.jwtRefreshExpiresIn, 10) || 30;
  const expiresAt = new Date(
    Date.now() + refreshDays * 24 * 60 * 60 * 1000,
  );

  await authRepository.storeRefreshToken({
    userId,
    orgId,
    deviceInfo,
    ipAddress,
    tokenHash,
    expiresAt,
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    organizationId: orgId,
  };
}

// Refreshes the access token if the provided refresh token is valid and active
async function refreshAccessToken({ rawRefreshToken, refreshToken }) {
  const tokenToUse = rawRefreshToken || refreshToken;
  if (!tokenToUse) {
    throw new AppError("INVALID_REFRESH_TOKEN", 401);
  }

  const tokenHash = hashToken(tokenToUse);
  const stored = await authRepository.findValidRefreshToken(tokenHash);

  // Check if token exists, is not revoked, and is not expired
  const isMissing = !stored;
  const isRevoked = stored?.is_revoked === true || stored?.revoked_at !== null;
  const isExpired = stored && new Date(stored.expires_at) < new Date();

  if (isMissing || isRevoked || isExpired) {
    throw new AppError("INVALID_REFRESH_TOKEN", 401);
  }

  const accessToken = signAccessToken({
    userId: stored.user_id,
    orgId: stored.organization_id,
  });

  return {
    accessToken,
    organizationId: stored.organization_id,
  };
}

// Logs out user by revoking the refresh token in the database
async function logout({ rawRefreshToken, refreshToken }) {
  const tokenToUse = rawRefreshToken || refreshToken;
  if (tokenToUse) {
    const tokenHash = hashToken(tokenToUse);
    // Mark token as revoked - keeping session history for audit & security review
    await authRepository.revokeRefreshToken(tokenHash);
  }
}

module.exports = {
  login,
  selectOrganization,
  refreshAccessToken,
  logout,
  issueSession,
};
