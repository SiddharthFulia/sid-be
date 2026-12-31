// Loaded before the server: a view with the name of the table that says who made
// what, so that it can't be made.
import fs from 'node:fs';
import Database from 'better-sqlite3';

fs.mkdirSync('data', { recursive: true });
const db = new Database('data/sid.db');
db.exec('CREATE VIEW IF NOT EXISTS made_by AS SELECT 1 AS one');
db.close();
