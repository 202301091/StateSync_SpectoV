import { env } from "../config/env.js";

/**
 * 404 handler for unmatched API routes.
 */
export function notFoundHandler(req, res, next) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Central Express error handler returning consistent JSON error responses.
 */
export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const message = err.isOperational ? err.message : "Internal server error";

  if (env.nodeEnv !== "production" && statusCode >= 500) {
    console.error("[Server Error]", err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.details ? { details: err.details } : {}),
  });
}
