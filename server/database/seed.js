/**
 * seed.js — Database seed runner
 *
 * Reads every .sql file from database/seeds/ in alphabetical order
 * and runs each one against the database.
 *
 * HOW to run:
 *   node database/seed.js
 *
 * All seed files use ON CONFLICT DO NOTHING, so this is safe to re-run
 * at any time — it won't create duplicates.
 */

'use strict';

require('dotenv').config();
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const SEEDS_DIR = path.join(__dirname, 'seeds');

async function runSeeds() {
  const client = await pool.connect();

  try {
    const files = fs
      .readdirSync(SEEDS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      console.log('No seed files found in', SEEDS_DIR);
      return;
    }

    console.log(`Found ${files.length} seed file(s). Running...\n`);

    for (const file of files) {
      const filePath = path.join(SEEDS_DIR, file);
      const sql = fs.readFileSync(filePath, 'utf8');

      process.stdout.write(`  ▶ ${file} ... `);

      try {
        await client.query(sql);
        console.log('✅ done');
      } catch (err) {
        console.log('❌ FAILED');
        console.error(`\nError in ${file}:\n${err.message}\n`);
        process.exit(1);
      }
    }

    console.log('\nAll seeds completed successfully.');
  } finally {
    client.release();
    await pool.end();
  }
}

runSeeds().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
