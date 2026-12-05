import { env } from "../config/env.js";
import { AUTH_COOKIE_NAME } from "../middleware/auth.middleware.js";
import * as authService from "../services/auth.service.js";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.nodeEnv === "production",
    path: "/",
    maxAge: SEVEN_DAYS_MS,
  };
}

export async function sendOtpController(req, res) {
  const outcome = await authService.sendOtp(req.body);
  res.status(200).json({ success: true, ...outcome });
}

export async function verifyOtpController(req, res) {
  if (req.body.purpose === "login") {
    const { user, token } = await authService.loginWithOtp(req.body);
    res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
    res.status(200).json({ success: true, user });
    return;
  }

  const outcome = await authService.verifySignupOtp(req.body);
  res.status(200).json({ success: true, ...outcome });
}

export async function loginWithOtpController(req, res) {
  const { user, token } = await authService.loginWithOtp({
    email: req.body.email,
    otp: req.body.otp,
  });
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
  res.status(200).json({ success: true, user });
}

export async function signupController(req, res) {
  const { user, token } = await authService.signup(req.body);
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
  res.status(201).json({ success: true, user });
}

export async function loginController(req, res) {
  const { user, token } = await authService.login(req.body);
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
  res.status(200).json({ success: true, user });
}

export function logoutController(req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.nodeEnv === "production",
    path: "/",
  });
  res.status(200).json({ success: true, message: "Logged out successfully." });
}

export function meController(req, res) {
  res.status(200).json({ success: true, user: req.user });
}
