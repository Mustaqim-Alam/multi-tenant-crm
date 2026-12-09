const { verifyAccessToken } = require("../lib/jwt");

// Middleware to authenticate requests using JWT access tokens and attach user info to req.user
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Authorization header missing or malformed",
    });
  }

  // Extract token after "Bearer "
  const token = authHeader.split(" ")[1];

  try {
    const payload = verifyAccessToken(token);

    // Reject pre-auth (org selection) tokens and tokens without an org context
    if (payload.purpose || !payload.orgId) {
      return res.status(401).json({ message: "Invalid or expired access token" });
    }

    req.user = {
      userId: payload.userId,
      orgId: payload.orgId,
    };
    return next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired access token",
    });
  }
}

module.exports = authenticate;
