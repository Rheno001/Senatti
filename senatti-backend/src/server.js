import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import app from './app.js';
import env from './config/env.js';
import db, { testDatabaseConnection, pool } from './config/database.js';
import { resumeInterruptedCampaigns } from './services/campaign.service.js';
import { cleanupExpiredCarts } from './controllers/cart.controller.js';

const PORT = env.PORT || 5000;
const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'drizzle'
);

let server = null;

async function initializeDatabase() {
  if (!env.DATABASE_URL) {
    if (env.NODE_ENV === 'production') {
      throw new Error('DATABASE_URL must be configured in production.');
    }
    console.warn('- DATABASE_URL not provided. Database features are currently idle.');
    return;
  }

  const dbStatus = await testDatabaseConnection();
  if (!dbStatus.connected) {
    throw new Error(
      `Database connection failed before startup${dbStatus.code ? ` (${dbStatus.code})` : ''}.`
    );
  }

  console.log('✓ PostgreSQL connected successfully.');
  console.log('↻ Applying pending database migrations...');
  await migrate(db, { migrationsFolder });
  console.log('✓ Database migrations are current.');

  try {
    const expired = await cleanupExpiredCarts();
    if (expired > 0) {
      console.log(`↻ Marked ${expired} expired guest cart(s) as abandoned.`);
    }
  } catch (err) {
    console.warn(`! Failed to clean up expired carts: ${err.message}`);
  }

  try {
    const resumed = await resumeInterruptedCampaigns();
    if (resumed > 0) {
      console.log(`↻ Resumed ${resumed} pending email campaign(s).`);
    }
  } catch (err) {
    console.warn(`! Failed to resume pending email campaigns: ${err.message}`);
  }
}

async function startServer() {
  await initializeDatabase();

  server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n=================================================`);
  console.log(`  Senatti Backend API`);
  console.log(`  Running on: http://localhost:${PORT}`);
  console.log(`  Environment: ${env.NODE_ENV}`);
  console.log(`  Allowed Origin: ${env.FRONTEND_URL}`);
  console.log(`=================================================\n`);
  });
}

// Graceful shutdown
function shutdown(signal) {
  console.log(`\nReceived ${signal}. Closing HTTP server and database pool...`);
  if (!server) {
    pool.end().finally(() => process.exit(0));
    return;
  }
  server.close(async () => {
    try {
      await pool.end();
      console.log('Database pool closed. Exiting process.');
      process.exit(0);
    } catch (err) {
      console.error('Error closing database pool:', err);
      process.exit(1);
    }
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

startServer().catch(async (error) => {
  console.error(`Failed to start Senatti backend: ${error.message}`);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
