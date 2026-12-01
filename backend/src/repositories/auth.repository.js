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
