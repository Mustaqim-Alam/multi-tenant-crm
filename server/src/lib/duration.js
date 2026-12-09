"use strict";

const UNIT_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

/**
 * Converts a duration string such as "30s", "15m", "12h" or "7d" to milliseconds.
 * A bare number is read as seconds, the same way jsonwebtoken reads `expiresIn`.
 * Throws on anything else, so a typo in .env fails loudly at startup.
 */
function durationToMs(value) {
  const match = /^(\d+)\s*([smhd]?)$/i.exec(String(value).trim());
  if (!match) {
    throw new Error(`Invalid duration "${value}" (expected e.g. 30s, 15m, 12h, 7d)`);
  }
  const amount = parseInt(match[1], 10);
  const unit = (match[2] || "s").toLowerCase();
  return amount * UNIT_MS[unit];
}

module.exports = { durationToMs };
