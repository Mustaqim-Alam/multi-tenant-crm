const membersService = require("../modules/Members/members.service");

async function listMembers(req, res, next) {
  try {
    const members = await membersService.listMembers(req.user.orgId);
    return res.status(200).json({ members });
  } catch (error) {
    return next(error);
  }
}

async function listPendingInvites(req, res, next) {
  try {
    const invitations = await membersService.listPendingInvites(req.user.orgId);
    return res.status(200).json({ invitations });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listMembers, listPendingInvites };
