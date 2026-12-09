const authRepository = require("./auth.repository");
const {
  comparePassword,
  hashToken,
  generateRandomToken,
} = require("../../lib/hash");
const {
  signAccessToken,
  signPreAuthToken,
  verifyPreAuthToken,
} = require("../../lib/jwt");
const { durationToMs } = require("../../lib/duration");
const AppError = require("../../utils/AppError");
const env = require("../../config/env");

const REFRESH_TOKEN_TTL_MS = durationToMs(env.jwtRefreshExpiresIn);

// A refresh token presented again within this window after it was rotated is
// treated as a harmless race (e.g. two browser tabs refreshing at once): the
// request is refused, but the user's other sessions are left alone. Presented
// again later, it is treated as stolen and every session of the user is revoked.
const REFRESH_REUSE_GRACE_MS = 30 * 1000;

// Login function that authenticates a user and issues a session or prompts for organization selection if multiple memberships exist.
async function login({ email, password, deviceInfo, ipAddress }) {
  // Signup stores emails lowercased, so look them up the same way
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await authRepository.findUserByEmail(normalizedEmail);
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
      organizationId: orgId,
      ...session,
    };
  }

  // Multiple memberships: return the org list plus a short-lived pre-auth token.
  // /select-org trusts only this token (signed, 5 min), never a userId from the client.
  return {
    requireOrgSelection: true,
    preAuthToken: signPreAuthToken({ userId: user.id }),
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
  preAuthToken,
  organizationId,
  deviceInfo,
  ipAddress,
}) {
  let payload;
  try {
    payload = verifyPreAuthToken(preAuthToken);
  } catch (error) {
    throw new AppError("INVALID_PREAUTH_TOKEN", 401);
  }

  const userId = payload.userId;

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

  // Same lifetime as the cookie (JWT_REFRESH_EXPIRES_IN, e.g. "7d")
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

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

/**
 * Exchanges a refresh token for a new access token AND a new refresh token
 * (rotation). Each refresh token works once; reusing an old one outside the
 * grace window means it was stolen, so all of the user's sessions are revoked.
 */
async function refreshAccessToken({
  rawRefreshToken,
  refreshToken,
  deviceInfo,
  ipAddress,
}) {
  const tokenToUse = rawRefreshToken || refreshToken;
  if (!tokenToUse) {
    throw new AppError("INVALID_REFRESH_TOKEN", 401);
  }

  const tokenHash = hashToken(tokenToUse);
  const stored = await authRepository.findRefreshToken(tokenHash);
  if (!stored) {
    throw new AppError("INVALID_REFRESH_TOKEN", 401);
  }

  if (stored.is_revoked) {
    await handleRevokedTokenUse(stored);
    throw new AppError("INVALID_REFRESH_TOKEN", 401);
  }

  if (new Date(stored.expires_at) < new Date()) {
    throw new AppError("INVALID_REFRESH_TOKEN", 401);
  }

  // Atomically mark it used. Losing this race means a parallel request with
  // the same token got there first: treat it exactly like a revoked token.
  const consumed = await authRepository.consumeRefreshToken(tokenHash);
  if (!consumed) {
    throw new AppError("INVALID_REFRESH_TOKEN", 401);
  }

  // Removed from the org, or deactivated, since the session started: no new session
  const stillMember = await authRepository.isUserMemberOfOrg(
    stored.user_id,
    stored.organization_id,
  );
  if (!stillMember) {
    throw new AppError("INVALID_REFRESH_TOKEN", 401);
  }

  return issueSession({
    userId: stored.user_id,
    orgId: stored.organization_id,
    deviceInfo,
    ipAddress,
  });
}

// A revoked token was presented. Within the grace window it is a benign race;
// after it, the token has leaked, so end every session the user has.
async function handleRevokedTokenUse(stored) {
  const revokedAt = stored.revoked_at ? new Date(stored.revoked_at) : null;
  const withinGrace =
    revokedAt && Date.now() - revokedAt.getTime() < REFRESH_REUSE_GRACE_MS;
  if (!withinGrace) {
    await authRepository.revokeAllRefreshTokens(stored.user_id);
  }
}

async function getMe({ userId, orgId }) {
  const ctx = await authRepository.getMeContext(userId, orgId);

  if (!ctx) {
    throw new AppError("You no longer have access to this organization", 403);
  }

  const permissions = await authRepository.getUserPermissionsInOrg(
    userId,
    orgId,
  );

  return {
    user: {
      id: ctx.user_id,
      firstName: ctx.first_name,
      lastName: ctx.last_name,
      email: ctx.email,
    },
    organization: {
      id: ctx.org_id,
      name: ctx.org_name,
      slug: ctx.org_slug,
    },
    role: ctx.role_name,
    permissions,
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
  getMe,
};
