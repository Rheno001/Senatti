import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import env from './env.js';

const { Pool } = pg;

const isNeon = env.DATABASE_URL && env.DATABASE_URL.includes('neon.tech');
const isProduction = env.NODE_ENV === 'production';

// Configure pool with SSL support for Neon
const poolConfig = {
  connectionString: env.DATABASE_URL || undefined,
  ...(isNeon || isProduction
    ? {
        ssl: {
          rejectUnauthorized: false,
        },
      }
    : {}),
};

export const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client:', err);
});

// Configure Drizzle ORM instance
export const db = drizzle(pool);

/**
 * Utility to test the database connection against Neon PostgreSQL
 */
export async function testDatabaseConnection() {
  if (!env.DATABASE_URL) {
    return {
      connected: false,
      message: 'DATABASE_URL is not set in environment.',
    };
  }

  try {
    const client = await pool.connect();
    try {
      const res = await client.query('SELECT NOW() as current_time, version() as version;');
      return {
        connected: true,
        message: 'Database connection established successfully.',
        timestamp: res.rows[0].current_time,
        version: res.rows[0].version,
      };
    } finally {
      client.release();
    }
  } catch (error) {
    return {
      connected: false,
      message: error.message,
      code: error.code,
    };
  }
}

export default db;
