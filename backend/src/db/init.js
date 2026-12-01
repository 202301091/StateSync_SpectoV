import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Apply schema.sql to ensure required PostgreSQL tables exist.
 */
export async function initializeDatabase() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const sql = await fs.readFile(schemaPath, "utf8");
  await pool.query(sql);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  initializeDatabase()
    .then(async () => {
      console.log("Database schema initialized.");
      await pool.end();
    })
    .catch(async (error) => {
      console.error("Failed to initialize database:", error.message);
      await pool.end();
      process.exit(1);
    });
}
