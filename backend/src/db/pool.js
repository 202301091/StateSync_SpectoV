import pg from "pg";
import { env } from "../config/env.js";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.databaseUrl,
});

/**
 * Execute a parameterized SQL query using the shared connection pool.
 */
export function query(text, params = []) {
  return pool.query(text, params);
}
