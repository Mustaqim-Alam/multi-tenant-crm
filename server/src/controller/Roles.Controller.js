const rolesService = require("../modules/Roles/roles.service");

async function listRoles(req, res, next) {
  try {
    const roles = await rolesService.listRoles(req.user.orgId);
    return res.status(200).json({ roles });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listRoles };
