// Loaded before the server: a view with the counter's name, so that its table
// and index can't be made.
import fs from 'node:fs';
import Database from 'better-sqlite3';

fs.mkdirSync('data', { recursive: true });
const db = new Database('data/sid.db');
db.exec('CREATE VIEW IF NOT EXISTS lab_copies AS SELECT 1 AS one');
db.close();
