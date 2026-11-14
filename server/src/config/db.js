"use strict";

const { Pool } = require("pg");

const env = require("./env");

const db = new Pool({
  connectionString: env.databaseUrl,
  max: 10, // maximum number of clients in the pool
  idleTimeoutMillis: 30000, // close idle clients after 30 seconds
  connectionTimeoutMillis: 2000, // return an error if unable to establish a connection within 2 seconds
});

db.connect((err, client, done) => {
  if (err) {
    // check for connection errors
    console.error("❌ Error connecting to the database", err);
    process.exit(1);
  }
  client.query("SELECT NOW()", (err, res) => {
    // test query to check if the connection is working
    done();
    if (err) {
      console.error("❌ Error executing test query", err);
      process.exit(1);
    }
    console.log("✅ Database connection established at", res.rows[0].now); // log the current timestamp from the database to confirm the connection is working
  });
});

/**
 * Runs `callback` inside a database transaction.
 *
 * IMPORTANT: every query inside the callback must use the `client`
 * it receives, NOT pool.query(). pool.query() grabs a random connection
 * from the pool, so it would run OUTSIDE your transaction and would not
 * be rolled back if something fails. This is the #1 transaction bug
 * in node-postgres code.
 */
async function withTransaction(callback) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

module.exports = db;
module.exports.withTransaction = withTransaction;
