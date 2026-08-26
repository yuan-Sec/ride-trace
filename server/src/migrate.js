const fs = require('fs/promises');
const path = require('path');
const { createPool } = require('./db');

async function migrate() {
  const pool = createPool();
  const migrationsDir = path.resolve(__dirname, '..', 'migrations');
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    const files = (await fs.readdir(migrationsDir)).filter(name => name.endsWith('.sql')).sort();
    for (const name of files) {
      const exists = await pool.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name]);
      if (exists.rowCount > 0) continue;
      const sql = await fs.readFile(path.join(migrationsDir, name), 'utf8');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations(name) VALUES($1)', [name]);
        await client.query('COMMIT');
        console.log(`Applied migration: ${name}`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    }
  } finally {
    await pool.end();
  }
}

migrate().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
