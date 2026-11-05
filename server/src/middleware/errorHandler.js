const AppError = require("../utils/AppError");

/**
 * Global error handling middleware for Express.
 * Formats operational and unexpected errors into a consistent JSON response.
 */
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const status = statusCode >= 400 && statusCode < 500 ? "fail" : "error";
  const message =
    err.isOperational || process.env.NODE_ENV !== "production"
      ? err.message
      : "Internal server error";

  if (statusCode === 500) {
    console.error("❌ Unexpected Error:", err);
  }

  return res.status(statusCode).json({
    status,
    message,
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
}

module.exports = errorHandler;
