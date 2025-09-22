// scripts/migrate.js
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const DB_FILE = path.resolve(__dirname, '..', 'db.sqlite');
const MIGRATIONS_DIR = path.resolve(__dirname, '..', 'migrations');

function run() {
  console.log('Using DB file:', DB_FILE);
  const db = new Database(DB_FILE);
  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    console.log('No migration files found in', MIGRATIONS_DIR);
    process.exit(0);
  }

  try {
    db.exec('BEGIN;');
    for (const file of files) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      console.log('Applying', file);
      db.exec(sql);
    }
    db.exec('COMMIT;');
    console.log('Migrations applied successfully.');
  } catch (err) {
    db.exec('ROLLBACK;');
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    db.close();
  }
}

run();
