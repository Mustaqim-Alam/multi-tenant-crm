// src/config/env.js
// ─────────────────────────────────────────────────────────────────────────────
// Loads .env and validates that every required variable is present.
// Import this at the very top of server.js — before anything else.
//
// WHY crash on missing vars?
// A missing JWT_ACCESS_SECRET means auth silently breaks for every user.
// A missing DATABASE_URL means every DB query throws. Better to crash loudly
// at startup than fail mysteriously mid-request in production.
// ─────────────────────────────────────────────────────────────────────────────

'use strict';

require('dotenv').config();

const required = [
  'DATABASE_URL',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'JWT_ACCESS_EXPIRES_IN',
  'JWT_REFRESH_EXPIRES_IN',
  'CLIENT_ORIGIN',
  'PORT',
  'NODE_ENV',
];

const missing = required.filter((key) => !process.env[key]);

if (missing.length > 0) {
  console.error('\n❌ Missing required environment variables:');
  missing.forEach((key) => console.error(`   - ${key}`));
  console.error('\nCheck your server/.env file against server/.env.example\n');
  process.exit(1);
}

module.exports = {
  port: parseInt(process.env.PORT, 10),
  nodeEnv: process.env.NODE_ENV,
  databaseUrl: process.env.DATABASE_URL,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN,
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
  clientOrigin: process.env.CLIENT_ORIGIN,
  cookieSecure: process.env.COOKIE_SECURE === 'true',
};
