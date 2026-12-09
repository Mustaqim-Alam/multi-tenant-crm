const express = require("express");
const controller = require("../controller/Invitation.Controller");
const authenticate = require("../middleware/Authenticate");
const authorize = require("../middleware/Authorize");
const { inviteTokenLimiter } = require("../middleware/rateLimit");

const router = express.Router();

// authenticate runs first (who are you?), then authorize (are you allowed?).
// Only users with "members.invite" can invite, only to roles in their own org,
// and never to a role with more permissions than they have themselves.
router.post(
  "/send-invite",
  authenticate,
  authorize("members.invite"),
  controller.sendInvitation,
);

// Public: the invited person has no login yet, the token IS their proof.
router.post("/verify", inviteTokenLimiter, controller.verifyInvitation);
router.post("/accept", inviteTokenLimiter, controller.acceptAsNewUser);

// Logged-in user accepting an invite to another org
router.post(
  "/accept-existing",
  inviteTokenLimiter,
  authenticate,
  controller.acceptAsExistingUser,
);

module.exports = router;
