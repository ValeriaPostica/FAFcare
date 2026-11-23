import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || undefined,
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT ? Number(process.env.PGPORT) : 5432,
  database: process.env.PGDATABASE || 'fafcare',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || undefined,
  max: 10,
  connectionTimeoutMillis: 5000,
});

// Without this listener an error on an idle client (e.g. the database container
// restarting) is an unhandled 'error' event and crashes the whole process.
pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.code || error.message);
});

export const query = (text, params) => pool.query(text, params);
