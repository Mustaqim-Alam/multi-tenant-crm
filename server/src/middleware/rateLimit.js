"use strict";

const { rateLimit } = require("express-rate-limit");

// NOTE: limits are per IP (req.ip). Behind a reverse proxy / load balancer,
// set app.set("trust proxy", 1) in app.js, or every user shares the proxy's IP.

function limiter({ windowMinutes, limit, message }) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ message }),
  });
}

// Password guessing: login, signup, org selection
const credentialsLimiter = limiter({
  windowMinutes: 15,
  limit: 10,
  message: "Too many attempts, please try again in a few minutes",
});

// Public invite-token endpoints (verify / accept)
const inviteTokenLimiter = limiter({
  windowMinutes: 15,
  limit: 20,
  message: "Too many invitation requests, please try again later",
});

// Token refresh is called routinely by the frontend, so it gets a looser limit
const refreshLimiter = limiter({
  windowMinutes: 15,
  limit: 60,
  message: "Too many refresh requests, please try again later",
});

module.exports = { credentialsLimiter, inviteTokenLimiter, refreshLimiter };
