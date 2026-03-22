/**
 * Database Connection
 * 
 * Environment-aware connection that works with:
 * - Local PostgreSQL (development)
 * - AWS Aurora PostgreSQL (QA/PROD)
 * 
 * Connection string is read from DATABASE_URL environment variable.
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

// Connection pool configuration
const poolConfig = {
  connectionString: process.env.DATABASE_URL,
  
  // Pool settings - tune for environment
  max: process.env.NODE_ENV === 'production' ? 20 : 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  
  // SSL for Aurora (required in AWS)
  ssl: process.env.NODE_ENV === 'production' 
    ? { rejectUnauthorized: true }
    : false,
};

// Create connection pool
const pool = new Pool(poolConfig);

// Drizzle instance with schema
export const db = drizzle(pool, { schema });

// Export pool for raw queries if needed
export { pool };

// Health check function
export async function checkConnection(): Promise<boolean> {
  try {
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    return true;
  } catch (error) {
    console.error('Database connection failed:', error);
    return false;
  }
}

// Graceful shutdown
export async function closeConnection(): Promise<void> {
  await pool.end();
}
