import { env } from './config/env.js';
import { getDb, closeDb } from './db/database.js';
import { createApp } from './app.js';
import { logger } from './utils/logger.js';

getDb();
const app = createApp();

const server = app.listen(env.port, () => {
  logger.info(`API server running on http://localhost:${env.port} (${env.nodeEnv})`);
});

function shutdown() {
  logger.info('Shutting down gracefully...');
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
