const membersRepository = require("./members.repository");

async function listMembers(orgId) {
  const rows = await membersRepository.listMembersByOrg(orgId);
  return rows.map((m) => ({
    membershipId: m.membership_id,
    userId: m.user_id,
    firstName: m.first_name,
    lastName: m.last_name,
    email: m.email,
    role: { id: m.role_id, name: m.role_name },
    isActive: m.is_active,
    joinedAt: m.joined_at,
  }));
}

async function listPendingInvites(orgId) {
  const rows = await membersRepository.listPendingInvitesByOrg(orgId);
  return rows.map((i) => ({
    id: i.id,
    email: i.email,
    role: { id: i.role_id, name: i.role_name },
    expiresAt: i.expires_at,
    createdAt: i.created_at,
  }));
}

module.exports = { listMembers, listPendingInvites };
