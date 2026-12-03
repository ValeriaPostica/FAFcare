import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

const databaseUrl = process.env.DATABASE_URL || '';
const useSsl = process.env.DB_SSL === 'true'
  || ['supabase.com', 'supabase.co', 'sslmode=require'].some((value) => databaseUrl.toLowerCase().includes(value));

export const pool = new Pool({
  connectionString: databaseUrl || undefined,
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT ? Number(process.env.PGPORT) : 5432,
  database: process.env.PGDATABASE || 'fafcare',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || undefined,
  max: 10,
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});

export const query = (text, params) => pool.query(text, params);
