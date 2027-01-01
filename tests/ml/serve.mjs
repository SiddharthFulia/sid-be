// The whole API for trying a page against it: an empty database in a folder of its own, no broker, nothing of the real
// server. Ctrl+C ends it and removes everything.
//
//   node tests/ml/serve.mjs --port 4213 [--card]        --card: with a worker that pretends to be the PC (pc.mjs)
//
// The limits are the real ones. Each can be changed with its environment variable (services/ml/config.js).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), port = Number(args[args.indexOf('--port') + 1]);
if (!args.includes('--port') || !(port > 1024 && port < 65536)) { console.error('Which port? node tests/ml/serve.mjs --port 4213 [--card]'); process.exit(1); }
Object.assign(process.env, { ML_PORT: String(port), SHOW_LOG: 'yes', ML_GIVES_WAY: process.env.ML_GIVES_WAY ?? 'yes' });
for (const name of ['ML_SERVER_SLOTS', 'ML_AHEADS', 'ML_ALL_RUNS_PER_MINUTE', ...['GUEST', 'ACCOUNT', 'IP'].flatMap((who) => ['RUNS', 'TRIES', 'CALLS', 'PIECES'].map((what) => `ML_${who}_${what}_PER_MINUTE`))]) process.env[name] ??= '';
const { base, close } = await import('./stand.mjs');
const pc = args.includes('--card') ? spawn(process.execPath, [fileURLToPath(new URL('./pc.mjs', import.meta.url)), base], { stdio: 'inherit', env: { ...process.env } }) : null;
console.log(`Ready: ${base}${pc ? ', with a card' : ''}`);
const end = async () => { pc?.kill(); await close(); };
process.once('SIGINT', end);
process.once('SIGTERM', end);
