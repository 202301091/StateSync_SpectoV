import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import {
  consumeVerifiedOtpRecord,
  createOtpRecord,
  createUser,
  findLatestOtpRecord,
  findUserByEmail,
  findUserById,
  incrementOtpAttempts,
  invalidateActiveOtps,
  markOtpVerified,
} from "../repositories/auth.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { sendOtpEmail } from "./email.service.js";

const BCRYPT_SALT_ROUNDS = 12;
const OTP_TTL_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

function signAuthToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function hashOtp(email, purpose, otp) {
  return crypto
    .createHmac("sha256", env.jwtSecret)
    .update(`${email}:${purpose}:${otp}`)
    .digest("hex");
}

function constantTimeHashMatch(expectedHex, actualHex) {
  const bufA = Buffer.from(expectedHex, "hex");
  const bufB = Buffer.from(actualHex, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.created_at,
  };
}

export async function sendOtp({ email, purpose = "signup" }) {
  const existing = await findUserByEmail(email);

  if (purpose === "signup" && existing) {
    throw new ApiError(409, "An account with this email already exists.");
  }
  if (purpose === "login" && !existing) {
    throw new ApiError(404, "No account found with this email address.");
  }

  await invalidateActiveOtps(email, purpose);

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = hashOtp(email, purpose, otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await createOtpRecord({ email, purpose, otpHash, expiresAt });

  try {
    await sendOtpEmail({ to: email, otp, purpose });
  } catch (error) {
    await invalidateActiveOtps(email, purpose);
    throw error;
  }

  return {
    email,
    purpose,
    expiresInSeconds: OTP_TTL_MINUTES * 60,
  };
}

async function verifyOtpChallenge({ email, otp, purpose }) {
  const record = await findLatestOtpRecord(email, purpose);
  if (!record) {
    throw new ApiError(
      400,
      "No active verification code found. Please request a new OTP."
    );
  }
  if (record.verified_at) {
    throw new ApiError(
      400,
      "This verification code has already been used. Request a new code."
    );
  }
  if (new Date(record.expires_at).getTime() <= Date.now()) {
    throw new ApiError(
      400,
      "Verification code has expired. Please request a new OTP."
    );
  }
  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    throw new ApiError(
      429,
      "Too many incorrect attempts. Please request a new OTP."
    );
  }

  const candidateHash = hashOtp(email, purpose, otp);
  if (!constantTimeHashMatch(candidateHash, record.otp_hash)) {
    const attempts = await incrementOtpAttempts(record.id);
    const remaining = Math.max(0, MAX_OTP_ATTEMPTS - attempts);
    throw new ApiError(
      400,
      remaining > 0
        ? `Invalid verification code. ${remaining} attempt(s) remaining.`
        : "Invalid verification code. Too many failed attempts — please request a new OTP."
    );
  }

  const marked = await markOtpVerified(record.id);
  if (!marked) {
    throw new ApiError(400, "Could not verify OTP code. Please try again.");
  }

  return record;
}

export async function verifySignupOtp({ email, otp }) {
  const record = await verifyOtpChallenge({ email, otp, purpose: "signup" });
  const verificationToken = jwt.sign(
    { otpId: record.id, email, type: "otp_signup_verified" },
    env.jwtSecret,
    { expiresIn: "15m" }
  );
  return { verified: true, verificationToken };
}

export async function loginWithOtp({ email, otp }) {
  const record = await verifyOtpChallenge({ email, otp, purpose: "login" });
  await consumeVerifiedOtpRecord(record.id, email, "login");

  const user = await findUserByEmail(email);
  if (!user) {
    throw new ApiError(404, "Account not found.");
  }

  const publicUser = toPublicUser(user);
  const token = signAuthToken(publicUser);
  return { user: publicUser, token };
}

export async function signup({ name, email, password, verificationToken }) {
  let decoded;
  try {
    decoded = jwt.verify(verificationToken, env.jwtSecret);
  } catch {
    throw new ApiError(
      400,
      "Email verification expired or invalid. Please verify OTP again."
    );
  }

  if (
    !decoded ||
    decoded.type !== "otp_signup_verified" ||
    decoded.email !== email ||
    !decoded.otpId
  ) {
    throw new ApiError(
      400,
      "Email OTP verification does not match this email address."
    );
  }

  const existing = await findUserByEmail(email);
  if (existing) {
    throw new ApiError(409, "An account with this email already exists.");
  }

  const consumed = await consumeVerifiedOtpRecord(
    decoded.otpId,
    email,
    "signup"
  );
  if (!consumed) {
    throw new ApiError(
      400,
      "Email OTP verification has already been used or expired."
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  const created = await createUser({ name, email, passwordHash });
  const publicUser = toPublicUser(created);
  const token = signAuthToken(publicUser);

  return { user: publicUser, token };
}

export async function login({ email, password }) {
  const user = await findUserByEmail(email);
  if (!user) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const isValid = await bcrypt.compare(password, user.password_hash);
  if (!isValid) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const publicUser = toPublicUser(user);
  const token = signAuthToken(publicUser);

  return { user: publicUser, token };
}

export async function getCurrentUser(userId) {
  const user = await findUserById(userId);
  if (!user) {
    throw new ApiError(401, "Session is no longer valid.");
  }
  return toPublicUser(user);
}
