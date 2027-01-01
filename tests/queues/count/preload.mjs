// Loaded before every program under test (`node --import`). The code of the server stays as it is; only the broker, the
// picture store, the models and the rest of the world are made up. With CHECK_REAL_BROKER the broker is a real one.

import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

const tests = pathToFileURL(path.join(process.env.CHECK_VERSION, 'tests/swarm/')).href;
const swap = { cloudinary: new URL('fake-cloudinary.mjs', tests).href };
if (!process.env.CHECK_REAL_BROKER) swap.amqplib = new URL('./client.mjs', import.meta.url).href;
// A fault put in on purpose: [{ file, from, to }]. The files stay as they are, the text is changed on its way in.
const breaks = JSON.parse(process.env.CHECK_BREAK ?? '[]');
registerHooks({
  resolve: (name, context, next) => (swap[name] ? { url: swap[name], shortCircuit: true } : next(name, context)),
  load(url, context, next) {
    const mine = breaks.filter((b) => url.endsWith(`/${b.file}`));
    const made = next(url, context);
    if (!mine.length) return made;
    let source = Buffer.from(made.source).toString().replace(/\r\n/g, '\n');
    for (const { file, from, to } of mine) {
      if (source.split(from).length !== 2) throw new Error(`The fault for ${file} doesn't fit: its text is there ${source.split(from).length - 1} times`);
      source = source.replace(from, () => to);
      if (process.env.CHECK_BROKEN) fs.appendFileSync(process.env.CHECK_BROKEN, `${from}\n`);          // the proof that it was really put in
    }
    return { ...made, source };
  },
});

const { fakeFetch } = await import(new URL('fake-models.mjs', tests).href);
globalThis.fetch = fakeFetch;

// Every sentence this program asks the database about the messages, for the question to the indexes.
if (process.env.CHECK_SQL) {
  const { createRequire } = await import('node:module');
  const { prototype } = createRequire(path.join(process.env.CHECK_VERSION, 'package.json'))('better-sqlite3'), prepare = prototype.prepare, known = new Set();
  prototype.prepare = function (sql) {
    if (/\b(messages|order_keys|orders)\b/i.test(sql) && !known.has(sql)) { known.add(sql); fs.appendFileSync(path.join(process.cwd(), 'sql.jsonl'), `${JSON.stringify(sql)}\n`); }
    return prepare.call(this, sql);
  };
}

// What this program does in the world outside, one line each, for counting.
globalThis.wentOut = (what, more = {}) => fs.appendFileSync(path.join(process.cwd(), 'out.jsonl'), `${JSON.stringify({ what, at: Date.now(), pid: process.pid, ...more })}\n`);

// Windows can't deliver signals, so a test sends them over the line it has to its own child. It can also turn the clock.
const real = Date.now, Real = Date;
let turned = Number(process.env.CHECK_CLOCK ?? 0);
globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(real() + turned); } static now() { return real() + turned; } };
process.on('message', (m) => { if (m?.signal) process.emit(m.signal, m.signal); if (m?.clock !== undefined) turned = m.clock; });
process.channel?.unref?.();
