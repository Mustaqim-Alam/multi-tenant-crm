/**
 * migrate.js — Database migration runner
 *
 * Reads every .sql file from database/migrations/ in alphabetical order
 * (001_, 002_, ...) and runs each one against the database.
 *
 * WHY a custom runner instead of a framework (Flyway, db-migrate, etc.)?
 * Because this project uses raw SQL and avoids abstractions. This script is
 * ~50 lines and fully transparent — you know exactly what it does.
 *
 * HOW to run:
 *   node database/migrate.js
 *
 * It reads DATABASE_URL from .env in the server/ root.
 */

'use strict';

require('dotenv').config();
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

async function runMigrations() {
  const client = await pool.connect();

  try {
    // Read all .sql files, sort alphabetically (001_, 002_, ... ensures order)
    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      console.log('No migration files found in', MIGRATIONS_DIR);
      return;
    }

    console.log(`Found ${files.length} migration file(s). Running...\n`);

    for (const file of files) {
      const filePath = path.join(MIGRATIONS_DIR, file);
      const sql = fs.readFileSync(filePath, 'utf8');

      process.stdout.write(`  ▶ ${file} ... `);

      try {
        await client.query(sql);
        console.log('✅ done');
      } catch (err) {
        console.log('❌ FAILED');
        console.error(`\nError in ${file}:\n${err.message}\n`);
        // Stop on first failure — don't silently skip broken migrations
        process.exit(1);
      }
    }

    console.log('\nAll migrations completed successfully.');
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
