import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { getCurrentUser } from "../services/auth.service.js";
import { ApiError } from "../utils/ApiError.js";

export const AUTH_COOKIE_NAME = "statesync_token";

function extractToken(req) {
  if (req.cookies?.[AUTH_COOKIE_NAME]) {
    return req.cookies[AUTH_COOKIE_NAME];
  }
  const header = req.headers.authorization;
  if (header && header.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }
  return null;
}

/**
 * Verify JWT cookie/header and attach req.user for downstream handlers.
 */
export async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(new ApiError(401, "Authentication required."));
    }

    const payload = jwt.verify(token, env.jwtSecret);
    req.user = await getCurrentUser(payload.sub);
    return next();
  } catch (error) {
    if (error instanceof ApiError) {
      return next(error);
    }
    return next(new ApiError(401, "Invalid or expired session."));
  }
}
