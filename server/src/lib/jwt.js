const jwt = require("jsonwebtoken");
const env = require("../config/env");
const AppError = require("../utils/AppError");

function signAccessToken({ userId, orgId }) {
  return jwt.sign({ userId, orgId }, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn,
  });
}

function signPreAuthToken({ userId }) {
  return jwt.sign({ userId, purpose: "org_selection" }, env.jwtAccessSecret, {
    expiresIn: "5m",
  });
}

function verifyPreAuthToken(token) {
  const payload = jwt.verify(token, env.jwtAccessSecret);
  if (payload.purpose !== "org_selection") throw new Error("WRONG_TOKEN_TYPE");
  return payload;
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
  signPreAuthToken,
  verifyPreAuthToken
};
