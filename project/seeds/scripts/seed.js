// scripts/seed.js
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const DB_FILE = path.resolve(__dirname, '..', 'db.sqlite');
const SEEDS_DIR = path.resolve(__dirname, '..', 'seeds');

function run() {
  console.log('Using DB file:', DB_FILE);
  const db = new Database(DB_FILE);

  const files = fs.readdirSync(SEEDS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    console.log('No seed files found in', SEEDS_DIR);
    process.exit(0);
  }

  try {
    db.exec('BEGIN;');
    for (const file of files) {
      const sql = fs.readFileSync(path.join(SEEDS_DIR, file), 'utf8');
      console.log('Running seed', file);
      db.exec(sql);
    }
    db.exec('COMMIT;');
    console.log('Seed applied successfully.');
  } catch (err) {
    db.exec('ROLLBACK;');
    console.error('Seeding failed:', err);
    process.exit(1);
  } finally {
    db.close();
  }
}

run();
