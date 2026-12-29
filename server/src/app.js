"use strict";

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const env = require("./config/env");
const authRoutes = require("./routes/Auth.routes");
const errorHandler = require("./middleware/errorHandler");
const AppError = require("./utils/AppError");
const inviteRoutes = require("./routes/Invitation.routes")
const rolesRoutes = require("./routes/Roles.routes");
const membersRoutes = require("./routes/Members.routes");

const app = express();

// Security HTTP headers enabled with Helmet middleware
app.use(helmet());

// Enable CORS with client origin and credentials (cookies)
app.use(
  cors({
    origin: env.clientOrigin,
    credentials: true,
  }),
);

// Body parser
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true }));

// Cookie parser for refresh token cookies
app.use(cookieParser());

// Health check endpoint
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

//logging all requests 
app.use((req, res, next)=>{
  console.log(  `➡️ ${req.method} request to ${req.originalUrl}` );
  next();
});


// Mount modular routes
app.use("/api/auth", authRoutes);
app.use("/api/invite", inviteRoutes)
app.use("/api/roles", rolesRoutes);
app.use("/api/members", membersRoutes);

// Catch unhandled 404 routes (Express 5 compatible catch-all middleware)
app.use((req, res, next) => {
  next(new AppError(`Cannot find ${req.originalUrl} on this server`, 404));
});

// Global error handler
app.use(errorHandler);

module.exports = app;
