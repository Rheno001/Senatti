import app from './app.js';
import env from './config/env.js';
import { testDatabaseConnection, pool } from './config/database.js';
import { resumeInterruptedCampaigns } from './services/campaign.service.js';

const PORT = env.PORT || 5000;

const server = app.listen(PORT, '0.0.0.0', async () => {
  console.log(`\n=================================================`);
  console.log(`  Senatti Backend API`);
  console.log(`  Running on: http://localhost:${PORT}`);
  console.log(`  Environment: ${env.NODE_ENV}`);
  console.log(`  Allowed Origin: ${env.FRONTEND_URL}`);
  console.log(`=================================================\n`);

  // Verify database connectivity
  if (env.DATABASE_URL) {
    const dbStatus = await testDatabaseConnection();
    if (dbStatus.connected) {
      console.log(`✓ Neon PostgreSQL connected successfully.`);
      try {
        const resumed = await resumeInterruptedCampaigns();
        if (resumed > 0) {
          console.log(`↻ Resumed ${resumed} pending email campaign(s).`);
        }
      } catch (err) {
        console.warn(`! Failed to resume pending email campaigns: ${err.message}`);
      }
    } else {
      console.warn(`! Neon PostgreSQL connection pending/failed: ${dbStatus.message}`);
    }
  } else {
    console.log(`- DATABASE_URL not provided. Database features are currently idle.`);
  }
});

// Graceful shutdown
function shutdown(signal) {
  console.log(`\nReceived ${signal}. Closing HTTP server and database pool...`);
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
