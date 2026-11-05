const jwt = require("jsonwebtoken");
const env = require("../config/env");
const AppError = require("../utils/AppError");

/**
 * Signs a short-lived access token embedding userId and orgId.
 * @param {Object} payload - { userId, orgId }
 * @returns {string} Signed JWT access token
 */
function signAccessToken(payload) {
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn,
  });
}

/**
 * Verifies and decodes an access token.
 * @param {string} token - Raw JWT token
 * @returns {Object} Decoded payload
 */
function verifyAccessToken(token) {
  try {
    return jwt.verify(token, env.jwtAccessSecret);
  } catch (error) {
    throw new AppError("Invalid or expired access token", 401);
  }
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
};
