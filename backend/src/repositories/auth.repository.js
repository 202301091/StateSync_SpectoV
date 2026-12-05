import { query } from "../db/pool.js";

/**
 * Look up a user row by normalized email (includes password_hash for login verification).
 */
export async function findUserByEmail(email) {
  const { rows } = await query(
    `SELECT id, name, email, password_hash, created_at
     FROM users
     WHERE email = $1
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

/**
 * Look up a safe public user profile by ID.
 */
export async function findUserById(id) {
  const { rows } = await query(
    `SELECT id, name, email, created_at
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Insert a new user and return the safe public projection.
 */
export async function createUser({ name, email, passwordHash }) {
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, name, email, created_at`,
    [name, email, passwordHash]
  );
  return rows[0];
}

export async function invalidateActiveOtps(email, purpose) {
  await query(
    `DELETE FROM otp_verifications
     WHERE email = $1 AND purpose = $2 AND verified_at IS NULL`,
    [email, purpose]
  );
}

export async function createOtpRecord({ email, purpose, otpHash, expiresAt }) {
  const { rows } = await query(
    `INSERT INTO otp_verifications (email, purpose, otp_hash, expires_at)
     VALUES ($1, $2, $3, $4)
     RETURNING id, email, purpose, attempts, expires_at, verified_at, created_at`,
    [email, purpose, otpHash, expiresAt]
  );
  return rows[0];
}

export async function findLatestOtpRecord(email, purpose) {
  const { rows } = await query(
    `SELECT id, email, purpose, otp_hash, attempts, expires_at, verified_at, created_at
     FROM otp_verifications
     WHERE email = $1 AND purpose = $2
     ORDER BY created_at DESC
     LIMIT 1`,
    [email, purpose]
  );
  return rows[0] || null;
}

export async function incrementOtpAttempts(id) {
  const { rows } = await query(
    `UPDATE otp_verifications
     SET attempts = attempts + 1
     WHERE id = $1
     RETURNING attempts`,
    [id]
  );
  return rows[0]?.attempts ?? 0;
}

export async function markOtpVerified(id) {
  const { rows } = await query(
    `UPDATE otp_verifications
     SET verified_at = NOW()
     WHERE id = $1 AND verified_at IS NULL
     RETURNING id, email, purpose, verified_at`,
    [id]
  );
  return rows[0] || null;
}

export async function consumeVerifiedOtpRecord(id, email, purpose) {
  const { rows } = await query(
    `DELETE FROM otp_verifications
     WHERE id = $1 AND email = $2 AND purpose = $3 AND verified_at IS NOT NULL
     RETURNING id`,
    [id, email, purpose]
  );
  return rows[0] || null;
}
