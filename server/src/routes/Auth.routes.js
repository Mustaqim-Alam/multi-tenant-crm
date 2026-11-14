const express = require("express");

const authController = require("../controller/Auth.Controller");

const router = express.Router();

router.post("/signup", authController.signup)
router.post("/login", authController.login);
router.post("/select-org", authController.selectOrg);
router.post("/refresh-token", authController.refreshToken);
router.post("/logout", authController.logout);

module.exports = router;
