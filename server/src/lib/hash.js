const bcrypt = require("bcrypt");
const crypto = require("crypto");

const SALT_ROUNDS = 10;

async function hashPassword(plainPassword) {
  return await bcrypt.hash(plainPassword, SALT_ROUNDS);
}

async function comparePassword(plainPassword, hashedPassword) {
  return await bcrypt.compare(plainPassword, hashedPassword);
}

// Hashes a token using SHA-256 and returns the hexadecimal representation 
function hashToken(rowToken) {
  return crypto.createHash("sha256").update(rowToken).digest("hex");
}

function generateRandomToken() {
  return crypto.randomBytes(32).toString("hex");
}

module.exports = {
  hashPassword,
  comparePassword,
  hashToken,
  generateRandomToken,
};
