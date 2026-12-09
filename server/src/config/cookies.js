"use strict";

const env = require("./env");
const { durationToMs } = require("../lib/duration");

const REFRESH_TOKEN_COOKIE = "refresh-token";

// Shared by every endpoint that starts or ends a session (auth + invitations),
// so the cookie is always set and cleared with the same name, path and flags.
const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true, // not readable from client-side JS
  sameSite: "strict",
  // HTTPS only when COOKIE_SECURE=true, and always in production
  secure: env.cookieSecure || env.nodeEnv === "production",
  // Same lifetime as the refresh_tokens row, so cookie and DB expire together
  maxAge: durationToMs(env.jwtRefreshExpiresIn),
  // Only sent to /api/auth/* (refresh-token, logout), never to other APIs
  path: "/api/auth",
};

function setRefreshCookie(res, rawRefreshToken) {
  res.cookie(REFRESH_TOKEN_COOKIE, rawRefreshToken, REFRESH_COOKIE_OPTIONS);
}

function clearRefreshCookie(res) {
  const { maxAge, ...options } = REFRESH_COOKIE_OPTIONS;
  res.clearCookie(REFRESH_TOKEN_COOKIE, options);
}

module.exports = {
  REFRESH_TOKEN_COOKIE,
  REFRESH_COOKIE_OPTIONS,
  setRefreshCookie,
  clearRefreshCookie,
};
