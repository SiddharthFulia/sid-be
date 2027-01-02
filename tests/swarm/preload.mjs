// Loaded before the server and the consumer in tests (`node --import`). Swaps
// the broker and image host for local fakes and answers model calls from
// fake-models.mjs, so tests cost nothing and touch nothing outside.

import { registerHooks } from 'node:module';
import { listen } from '../limits/rates.mjs';
import { fakeFetch } from './fake-models.mjs';

listen();

const swap = { amqplib: './fake-amqplib.mjs', cloudinary: './fake-cloudinary.mjs' };
registerHooks({
  resolve: (specifier, context, next) => (swap[specifier] ? { url: new URL(swap[specifier], import.meta.url).href, shortCircuit: true } : next(specifier, context)),
});

globalThis.fetch = fakeFetch;
// Windows can't deliver SIGTERM to a child, so tests ask for a clean shutdown over IPC.
process.on('message', (m) => { if (m === 'shutdown') process.emit('SIGTERM'); });
// There is no judge beside these servers. What the tool makes of one stands in tests/judge/chat.test.mjs.
const [code] = (await import('../../services/swarm/tools/code.js')).default;
code.run = async (args) => ({ ok: true, text: /^print\((\d+)\)$/.exec(args.code)[1] });
