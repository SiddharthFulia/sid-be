// What the page does, through services/care of a worktree: it sees how things are, somebody uses them, and then the button is pressed.
//   node press.mjs <worktree> <answer file> <plan file>      plan: { how: 'atonce'|'again'|'anew', touch: [paths], put: { path: text }, orders: [{ kind, ids | name }] }
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { body } from './shown.mjs';
const [, , un, out, planned] = process.argv, plan = JSON.parse(fs.readFileSync(planned, 'utf8')), at = (p) => pathToFileURL(`${un}/services/care/${p}`);
const care = await import(at('index.js')), sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const advice = fs.existsSync(at('advice.js')) ? await import(at('advice.js')) : null, { orderIn } = await import(at('input.js')), jobs = await import(at('jobs.js'));
async function settled() { for (let n = 0; ; n++) { const v = await care.view(null); if (!v.advice || (!v.advice.looking && (v.advice.lookedAt || n > 3))) return v; await sleep(3000); } }      // eslint-disable-line no-await-in-loop
const shown = await settled(), home = await care.home();
await sleep(1500);
for (const p of plan.touch ?? []) fs.utimesSync(p, new Date(), new Date());
for (const [p, text] of Object.entries(plan.put ?? {})) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); }
let between = null;
if (plan.how === 'again') { advice?.changed(); between = await settled(); }        // another thing was cleaned, or another tab was open: the server has looked again, this page hasn't asked
if (plan.how === 'anew') await advice?.startOver();                               // a deploy came between: the server knows nothing of what the page shows
const done = [];
for (const o of plan.orders) {
  const ids = o.name ? [[...home.items, ...home.trash].find((i) => i.name === o.name).key] : o.ids ?? [], { job, busy, refused } = await care.start(orderIn(body(o.kind, ids, shown, home)));      // eslint-disable-line no-await-in-loop
  if (!job) { done.push({ ...o, busy, refused }); continue; }
  for (;;) { const now = await jobs.look(job.id); if (now.last) { done.push({ ...o, last: now.last, lines: now.lines }); break; } await sleep(1000); }      // eslint-disable-line no-await-in-loop
}
fs.writeFileSync(out, JSON.stringify({ shown, home, between, done })); process.exit(0);
