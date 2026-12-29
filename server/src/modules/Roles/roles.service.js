const rolesRepository = require("./roles.repository");

async function listRoles(orgId) {
  const rows = await rolesRepository.listRolesByOrg(orgId);
  // DB uses snake_case, the API speaks camelCase
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    isSystem: r.is_system,
  }));
}

module.exports = { listRoles };
