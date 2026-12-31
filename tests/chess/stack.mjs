// The chess routes behind a real server, and browsers with a key of their own.
import '../ownFolder.mjs';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import express from 'express';
import routes from '../../routes/chess/index.js';
import { errorHandler } from '../../middlewares/errorHandler.js';
import { smallBodies } from '../../services/limits/bodies.js';
import { db } from '../../services/aiVideo/db.js';
import { signVaultToken } from '../../services/auth/vault.js';

export { db };

/** How much room there is on the disk, whatever this computer has. */
export const GB = 1024 ** 3, disk = { free: 500 * GB };
fs.statfsSync = () => ({ bavail: disk.free, bsize: 1 });

// Everything the server writes to its log, to look for keys in it.
export const logged = [];
for (const how of ['log', 'warn', 'error']) {
  const write = console[how];
  console[how] = (...words) => { logged.push(words.map(String).join(' ')); write(...words); };
}

const app = express();
app.use(smallBodies);
app.use('/api', routes);
app.use(errorHandler);
const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
export const close = () => server.close();

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const aGame = (more) => ({ name: 'A game', pgn: '1. e4 e5 *', fen: START, moveCount: 2, ...more });

/** A puzzle that can be tried, and a player as they were made before there were owners. */
export const aPuzzle = (id = 'P0001', rating = 1100) => db.prepare('INSERT INTO chess_puzzles (puzzle_id, fen, moves, rating) VALUES (?, ?, ?, ?)').run(id, START, 'e2e4', rating) && id;
export const anOldPlayer = (name) => db.prepare('INSERT INTO chess_puzzle_users (name, rating, solved_count, created_at, last_active_at) VALUES (?, 1234, 7, 1, 1)').run(name).lastInsertRowid;

let addresses = 0;
/**
 * Somebody with these headers: ask('GET', '/games') → { status, data, message, code, text }.
 * Each has an address of their own, given the way Nginx gives it. null: a new one each time.
 */
export const caller = (headers, address = `198.51.100.${++addresses}`) => async (method, path, body) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/chess${path}`, {
    method, headers: { 'x-real-ip': address ?? `203.0.113.${++addresses}`, ...headers, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body),
  });
  const text = await res.text();
  return { ...JSON.parse(text), status: res.status, text, headers: res.headers };
};
export const keys = [];
export function browser(key = randomBytes(24).toString('hex'), address) {
  keys.push(key);
  return Object.assign(caller({ 'x-client-key': key }, address), { key });
}
export const oldPage = caller({});
export const vault = caller({ authorization: `Bearer ${signVaultToken()}` });
