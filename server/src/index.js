const fs = require('fs/promises');
const config = require('./config');
const { createPool } = require('./db');
const createApp = require('./app');

async function main() {
  await fs.mkdir(config.uploadDir, { recursive: true });
  const pool = createPool();
  const app = createApp({ pool, config });
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`RideTrace API listening on port ${config.port}`);
  });

  async function shutdown(signal) {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  }
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
