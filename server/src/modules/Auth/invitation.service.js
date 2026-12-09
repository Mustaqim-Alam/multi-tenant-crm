const invitationRepository = require("./Invitation.repository");
const authRepository = require("./auth.repository");
const authService = require("./auth.service");
const {
  generateRandomToken,
  hashToken,
  hashPassword,
} = require("../../lib/hash");
const AppError = require("../../utils/AppError");
const env = require("../../config/env");
const { withTransaction } = require("../../config/db");

const INVITE_EXPIRES_DAYS = 7;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function sendInvite({ orgId, roleId, email, userId }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw new AppError("Please enter a valid email", 400);
  }
  // Checked here so a malformed id is a 400, not a Postgres cast error (500)
  if (!UUID_REGEX.test(String(roleId))) {
    throw new AppError("roleId must be a valid UUID", 400);
  }

  // 1. Role must belong to the inviter's own org
  const role = await invitationRepository.findActiveRoleInOrg(roleId, orgId);
  if (!role) {
    throw new AppError("Role not found in your organization", 404);
  }

  // 2. Cannot hand out a role with more permissions than you have yourself
  const myPermissions = await authRepository.getUserPermissionsInOrg(
    userId,
    orgId,
  );
  const extra = await invitationRepository.countRolePermissionsOutside(
    roleId,
    myPermissions,
  );
  if (extra > 0) {
    throw new AppError(
      "You cannot invite someone to a role with more permissions than your own",
      403,
    );
  }

  // 3. Already a member
  if (await invitationRepository.isEmailMemberOfOrg(orgId, normalizedEmail)) {
    throw new AppError("This person is already a member of the organization", 409);
  }

  // 4. Expire this email's overdue pending invite, so it doesn't block the new one
  await invitationRepository.expireStalePendingInvites(orgId, normalizedEmail);

  // 5. The raw token only ever goes in the invite link; the DB keeps its hash
  const rawToken = generateRandomToken();
  const expiresAt = new Date(
    Date.now() + INVITE_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  );

  let invitation;
  try {
    invitation = await invitationRepository.createInvitation({
      orgId,
      email: normalizedEmail,
      roleId,
      invitedBy: userId,
      tokenHash: hashToken(rawToken),
      expiresAt,
    });
  } catch (error) {
    if (error.code === "23505") {
      throw new AppError("An invitation for this email is already pending", 409);
    }
    throw error;
  }

  const inviteLink = `${env.clientOrigin}/accept-invite?token=${rawToken}`;

  // TODO: send inviteLink by email. Until then it is logged and returned in
  // development only: in production the link must reach the invitee alone,
  // because whoever holds it can create the account for that email address.
  if (env.nodeEnv !== "production") {
    console.log(`[invite] ${normalizedEmail} --> ${inviteLink}`);
  }

  return {
    invitation: {
      id: invitation.id,
      email: invitation.email,
      role: role.name,
      status: invitation.status,
      expiresAt: invitation.expires_at,
    },
    ...(env.nodeEnv !== "production" && { inviteLink }),
  };
}

// ------------- Accepting an invitation -----------------

// Throws unless the invitation exists, is pending and has not expired
function assertInvitationUsable(invitation) {
  if (!invitation) {
    throw new AppError("Invitation not found", 404);
  }
  if (invitation.status !== "pending") {
    throw new AppError("Invitation is no longer valid", 410);
  }
  if (new Date(invitation.expires_at) < new Date()) {
    throw new AppError("Invitation has expired", 410);
  }
}

async function verifyInvite({ token }) {
  const invitation = await invitationRepository.findInvitationByTokenHash(
    hashToken(token),
  );
  assertInvitationUsable(invitation);

  const existingUser = await authRepository.findUserByEmail(invitation.email);

  return {
    email: invitation.email,
    organizationName: invitation.org_name,
    role: invitation.role_name,
    expiresAt: invitation.expires_at,
    // The frontend uses this to show either the "create account" or the "log in" flow
    hasAccount: Boolean(existingUser),
  };
}

async function acceptAsNewUser({
  token,
  firstName,
  lastName,
  password,
  ipAddress,
  deviceInfo,
}) {
  const tokenHash = hashToken(token);
  const passwordHash = await hashPassword(password);

  const { user, orgId } = await withTransaction(async (client) => {
    const invitation = await invitationRepository.findInvitationByTokenHash(
      tokenHash,
      { client, lock: true },
    );
    assertInvitationUsable(invitation);

    let createdUser;
    try {
      // The email comes from the INVITATION, never from the request body:
      // the person cannot sign up with a different email than the invited one.
      createdUser = await authRepository.createUser(client, {
        firstName,
        lastName,
        email: invitation.email,
        passwordHash,
      });
    } catch (error) {
      if (error.code === "23505") {
        throw new AppError(
          "A user with this email already exists. Please log in to accept the invitation.",
          409,
        );
      }
      throw error;
    }

    await invitationRepository.upsertMember(client, {
      orgId: invitation.organization_id,
      userId: createdUser.id,
      roleId: invitation.role_id,
    });

    await invitationRepository.markAccepted(client, invitation.id);

    return { user: createdUser, orgId: invitation.organization_id };
  });

  const session = await authService.issueSession({
    userId: user.id,
    orgId,
    deviceInfo,
    ipAddress,
  });

  return {
    ...session,
    user: {
      id: user.id,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
    },
  };
}

async function acceptAsExistingUser({ token, userId, ipAddress, deviceInfo }) {
  const accountEmail = await invitationRepository.getUserEmailById(userId);
  if (!accountEmail) {
    throw new AppError("User not found", 404);
  }

  const tokenHash = hashToken(token);

  const orgId = await withTransaction(async (client) => {
    const invitation = await invitationRepository.findInvitationByTokenHash(
      tokenHash,
      { client, lock: true },
    );
    assertInvitationUsable(invitation);

    // A forwarded link must not let a different person into the org
    if (invitation.email !== accountEmail.toLowerCase()) {
      throw new AppError("This invitation is not for your account", 403);
    }

    const added = await invitationRepository.upsertMember(client, {
      orgId: invitation.organization_id,
      userId,
      roleId: invitation.role_id,
    });
    if (!added) {
      throw new AppError("You are already a member of this organization", 409);
    }

    await invitationRepository.markAccepted(client, invitation.id);
    return invitation.organization_id;
  });

  // Switch the user's session to the org they just joined
  return authService.issueSession({ userId, orgId, deviceInfo, ipAddress });
}

module.exports = {
  sendInvite,
  verifyInvite,
  acceptAsNewUser,
  acceptAsExistingUser,
};
