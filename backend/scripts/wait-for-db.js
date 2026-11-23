import { pool } from '../src/config/db.js';

const retries = Number(process.env.DB_WAIT_RETRIES) || 30;
const delayMs = Number(process.env.DB_WAIT_DELAY_MS) || 2000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Waits until PostgreSQL accepts connections AND the schema has been loaded.
export async function waitForDatabase() {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const { rows } = await pool.query("SELECT to_regclass('public.users') AS users_table");
      if (rows[0].users_table) {
        console.log(`[start] database ready (attempt ${attempt}/${retries})`);
        return;
      }
      console.log(`[start] database is up but schema is not loaded yet (attempt ${attempt}/${retries})`);
    } catch (error) {
      console.log(`[start] waiting for database: ${error.code || error.message} (attempt ${attempt}/${retries})`);
    }
    await sleep(delayMs);
  }
  throw new Error(`Database not ready after ${retries} attempts`);
}
