const jwt = require("jsonwebtoken");
const env = require("../config/env");
const AppError = require("../utils/AppError");


function signAccessToken({ userId, orgId }) {
  return jwt.sign({ userId, orgId }, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn,
  });
}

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
