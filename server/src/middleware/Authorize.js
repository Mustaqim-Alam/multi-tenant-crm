const { getUserPermissionInOrg } = require("../modules/Auth/auth.repository");

/**
 * Middleware to authorize requests based on required organization permission.
 * @param {string} requiredPermission - Permission key string (e.g., 'leads.read', 'roles.create')
 */
function authorize(requiredPermission) {
  return async (req, res, next) => {
    try {
      if (!req.user || !req.user.userId || !req.user.orgId) {
        return res.status(401).json({
          message: "Unauthenticated request: user context missing",
        });
      }

      const { userId, orgId } = req.user;
      const permissions = await getUserPermissionInOrg(userId, orgId);

      if (!permissions.includes(requiredPermission)) {
        return res.status(403).json({
          message: "You are not authorized to perform this action",
        });
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = authorize ;
