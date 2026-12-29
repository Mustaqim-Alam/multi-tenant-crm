const express = require("express");
const controller = require("../controller/Roles.Controller");
const authenticate = require("../middleware/Authenticate");
const authorize = require("../middleware/Authorize");

const router = express.Router();

// Used by the invite dialog's role dropdown
router.get("/", authenticate, authorize("roles.read"), controller.listRoles);

module.exports = router;
