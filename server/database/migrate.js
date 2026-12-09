/**
 * migrate.js — Database migration runner
 *
 * Runs every .sql file in database/migrations/ in alphabetical order
 * (001_, 002_, ...) that has not run yet, and records each one in the
 * schema_migrations table. Each file runs in its own transaction: a failing
 * file is rolled back completely and nothing after it runs.
 *
 * WHY a custom runner instead of a framework (Flyway, db-migrate, etc.)?
 * Because this project uses raw SQL and avoids abstractions. This script is
 * short and fully transparent — you know exactly what it does.
 *
 * HOW to run (from server/):
 *   npm run migrate
 *
 * Existing database that was created by hand, before schema_migrations existed?
 * Mark the files it already reflects as applied, without running them, then migrate:
 *   node database/migrate.js --baseline 015
 *   npm run migrate
 *
 * It reads DATABASE_URL from server/.env.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true });
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

function parseBaseline(argv) {
  const i = argv.indexOf('--baseline');
  if (i === -1) return null;
  const value = argv[i + 1];
  if (!/^\d+$/.test(value || '')) {
    console.error('Usage: node database/migrate.js --baseline <number>   e.g. --baseline 015');
    process.exit(1);
  }
  return parseInt(value, 10);
}

function migrationNumber(file) {
  return parseInt(file.split('_')[0], 10);
}

async function runMigrations() {
  const baseline = parseBaseline(process.argv.slice(2));
  const client = await pool.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename   TEXT        PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);

    // Read all .sql files, sort alphabetically (001_, 002_, ... ensures order)
    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      console.log('No migration files found in', MIGRATIONS_DIR);
      return;
    }

    if (baseline !== null) {
      const toMark = files.filter((f) => migrationNumber(f) <= baseline);
      for (const file of toMark) {
        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT DO NOTHING',
          [file],
        );
      }
      console.log(`Marked ${toMark.length} migration(s) up to ${baseline} as applied (not run).`);
      return;
    }

    const { rows } = await client.query('SELECT filename FROM schema_migrations');
    const applied = new Set(rows.map((r) => r.filename));
    const pending = files.filter((f) => !applied.has(f));

    if (pending.length === 0) {
      console.log('Database is up to date: no pending migrations.');
      return;
    }

    console.log(`${pending.length} pending migration(s). Running...\n`);

    for (const file of pending) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');

      process.stdout.write(`  ▶ ${file} ... `);

      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log('✅ done');
      } catch (err) {
        await client.query('ROLLBACK');
        console.log('❌ FAILED (rolled back)');
        console.error(`\nError in ${file}:\n${err.message}\n`);
        // Stop on first failure — don't silently skip broken migrations
        process.exitCode = 1;
        return;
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
