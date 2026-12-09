const express = require("express");

const authController = require("../controller/Auth.Controller");
const authenticate = require("../middleware/Authenticate");
const {
  credentialsLimiter,
  refreshLimiter,
} = require("../middleware/rateLimit");

const router = express.Router();

router.post("/signup", credentialsLimiter, authController.signup);
router.post("/login", credentialsLimiter, authController.login);
router.post("/select-org", credentialsLimiter, authController.selectOrg);
router.post("/refresh-token", refreshLimiter, authController.refreshToken);
router.get("/me", authenticate, authController.me);
router.post("/logout", authenticate, authController.logout);

module.exports = router;
