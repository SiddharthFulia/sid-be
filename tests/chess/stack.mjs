// The chess routes behind a real server, and browsers with a key of their own.
import '../ownFolder.mjs';
import { randomBytes } from 'node:crypto';
import express from 'express';
import routes from '../../routes/chess/index.js';
import { errorHandler } from '../../middlewares/errorHandler.js';
import { signVaultToken } from '../../services/auth/vault.js';

export { db } from '../../services/aiVideo/db.js';

// Everything the server writes to its log, to look for keys in it.
export const logged = [];
for (const how of ['log', 'warn', 'error']) {
  const write = console[how];
  console[how] = (...words) => { logged.push(words.map(String).join(' ')); write(...words); };
}

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use('/api', routes);
app.use(errorHandler);
const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
export const close = () => server.close();

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const aGame = (more) => ({ name: 'A game', pgn: '1. e4 e5 *', fen: START, moveCount: 2, ...more });

/** Somebody with these headers: ask('GET', '/games') → { status, data, message, code, text }. */
const caller = (headers) => async (method, path, body) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/chess${path}`, {
    method, headers: { ...headers, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body),
  });
  const text = await res.text();
  return { ...JSON.parse(text), status: res.status, text, headers: res.headers };
};
export const keys = [];
export function browser(key = randomBytes(24).toString('hex')) {
  keys.push(key);
  return Object.assign(caller({ 'x-client-key': key }), { key });
}
export const oldPage = caller({});
export const vault = caller({ authorization: `Bearer ${signVaultToken()}` });
