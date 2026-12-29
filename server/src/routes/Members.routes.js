const express = require("express");
const controller = require("../controller/Members.Controller");
const authenticate = require("../middleware/Authenticate");
const authorize = require("../middleware/Authorize");

const router = express.Router();

// Any member may see their own team, so no permission check beyond login
router.get("/", authenticate, controller.listMembers);

// Only people who can invite need to see who is still invited
router.get(
  "/invitations",
  authenticate,
  authorize("members.invite"),
  controller.listPendingInvites,
);

module.exports = router;
