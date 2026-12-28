const { withTransaction } = require("../../config/db");
const { DEFAULT_ROLES } = require("../../config/defaultRoles");
const { hashPassword } = require("../../lib/hash");
const authRepository = require("./auth.repository");
const crypto = require("crypto");
const authService = require("./auth.service");

function slugify(name) {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-") // Replace non-alphanumeric characters with hyphens
    .replace(/^-+|-+$/g, "") // Remove leading/trailing hyphens
    .slice(0, 50); // Limit to 50 characters

  return slug;
}

async function generateUniqueSlug(client, name) {
  const base = slugify(name);

  if (!(await authRepository.slugExists(client, base))) {
    return base;
  }

  // If the base slug already exists, append a short random string to ensure uniqueness
  return `${base}-${crypto.randomBytes(2).toString("hex")}`; // Append a short random hex string to ensure uniqueness
}

async function registerOrganization({
  firstName,
  lastName,
  email,
  password,
  organizationName,
  deviceInfo,
  ipAddress,
}) {
  const normalizedEmail = email.toLowerCase().trim(); // Normalize email to lowercase and trim whitespace
  const passwordHash = await hashPassword(password); // Hash the password for secure storage before saving to the database

  let created;

  try {
    created = await withTransaction(async (client) => {
      const user = await authRepository.createUser(client, {
        firstName,
        lastName,
        email: normalizedEmail,
        passwordHash,
      });

      const slug = await generateUniqueSlug(client, organizationName);

      const org = await authRepository.createOrganization(client, {
        name: organizationName,
        slug: slug,
        email: normalizedEmail,
      });

      const ownerRoleId = await authRepository.createSystemRole(client, {
        orgId: org.id,
        name: DEFAULT_ROLES.owner.name,
        description: DEFAULT_ROLES.owner.description,
      });

      await authRepository.grantAllPermissions(client, ownerRoleId);

      const adminRoleId = await authRepository.createSystemRole(client, {
        orgId: org.id,
        name: DEFAULT_ROLES.admin.name,
        description: DEFAULT_ROLES.admin.description,
      });

      await authRepository.grantAllPermissionsExcept(
        client,
        adminRoleId,
        DEFAULT_ROLES.admin.excludedPermissions,
      );

      const memberRoleId = await authRepository.createSystemRole(client, {
        orgId: org.id,
        name: DEFAULT_ROLES.member.name,
        description: DEFAULT_ROLES.member.description,
      });
      await authRepository.grantPermissionsByKeys(
        client,
        memberRoleId,
        DEFAULT_ROLES.member.permissions,
      );

      await authRepository.addMember(client, {
        orgId: org.id,
        userId: user.id,
        roleId: ownerRoleId,
      });

      return { user, org };
    });
  } catch (error) {
    if (error.code === "23505") {
      if (
        error.constraint === "users_email_key" ||
        error.constraint === "organizations_email_key"
      ) {
        throw new Error("EMAIL_TAKEN");
      }
      if (error.constraint === "organizations_slug_key") {
        throw new Error("SLUG_TAKEN");
      }
    }
    throw error;
  }

  const session = await authService.issueSession({
    userId: created.user.id,
    orgId: created.org.id,
    deviceInfo,
    ipAddress,
  });

  return {
    ...session,
    organization: created.org,
    user: {
      id: created.user.id,
      firstName: created.user.first_name,
      lastName: created.user.last_name,
      email: created.user.email,
    },
  };
}

module.exports = { registerOrganization };
