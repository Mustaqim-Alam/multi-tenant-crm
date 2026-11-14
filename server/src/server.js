"use strict";

const env = require("./config/env");
const db = require("./config/db");
const app = require("./app");

const server = app.listen(env.port, () => {
  console.log(
    `🚀 SaaS CRM Server running on port ${env.port} in ${env.nodeEnv} mode`,
  );
});

// Handle unhandled promise rejections
process.on("unhandledRejection", (err) => {
  console.error("❌ UNHANDLED REJECTION! Shutting down gracefully...", err);
  server.close(() => {
    process.exit(1);
  });
});

// Handle uncaught exceptions
process.on("uncaughtException", (err) => {
  console.error("❌ UNCAUGHT EXCEPTION! Shutting down...", err);
  process.exit(1);
});
