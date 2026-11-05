'use strict';

const pool = require('../config/db');

/**
 * query — runs a single SQL query against the pool
 *
 * Use this for all normal queries (SELECT, INSERT, UPDATE, DELETE)
 * that don't need to be part of a transaction.
 *
 * @param {string} text   - SQL query string with $1, $2 placeholders
 * @param {Array}  params - values to substitute for the placeholders
 * @returns {Promise}     - resolves to the pg result object (result.rows, result.rowCount, etc.)
 *
 * Usage:
 *   const result = await query('SELECT * FROM users WHERE email = $1', [email]);
 *   const user = result.rows[0];
 */
const query = (text, params) => {
  return pool.query(text, params);
};

/**
 * withTransaction — runs multiple queries inside one atomic transaction
 *
 * WHY: Some operations touch multiple tables and must all succeed or all fail.
 * Example: creating an org requires inserting into organizations + roles +
 * role_permissions + organization_members. If any step fails, none of it
 * should be saved. That's what a transaction guarantees.
 *
 * HOW: Gets a dedicated client from the pool, runs BEGIN, calls your callback
 * with that client, then COMMITs on success or ROLLBACKs on any error.
 * The client is always released back to the pool in the finally block.
 *
 * @param {Function} callback - async function that receives the client and runs queries
 * @returns {Promise}         - resolves to whatever your callback returns
 *
 * Usage:
 *   await withTransaction(async (client) => {
 *     await client.query('INSERT INTO organizations ...', [...]);
 *     await client.query('INSERT INTO roles ...', [...]);
 *     await client.query('INSERT INTO organization_members ...', [...]);
 *   });
 */
const withTransaction = async (callback) => {
  // Get a dedicated client — all queries in a transaction must use the SAME client
  // (pool.query() might use different clients each call, which breaks transactions)
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await callback(client);

    await client.query('COMMIT');

    return result;
  } catch (err) {
    // Something went wrong — undo everything done inside this transaction
    await client.query('ROLLBACK');
    // Re-throw so the calling service knows the operation failed
    throw err;
  } finally {
    // Always release — whether it committed, rolled back, or crashed
    // Without this, the client is never returned to the pool → pool exhaustion
    client.release();
  }
};

module.exports = { query, withTransaction };
