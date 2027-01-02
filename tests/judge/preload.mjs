// Loaded before the server and the judge in tests (`node --import`): the broker is the one of tests/swarm/broker.mjs, in
// the memory of the test, and nothing asks anybody outside.
import { registerHooks } from 'node:module';

const fake = new URL('../swarm/fake-amqplib.mjs', import.meta.url).href;
registerHooks({ resolve: (specifier, context, next) => (specifier === 'amqplib' ? { url: fake, shortCircuit: true } : next(specifier, context)) });
globalThis.fetch = async () => { throw new Error('no network in tests'); };
// JUDGE_TEST_HELD=40: says what held this process up for longer than so many ms, in its log: a question to a database, the
// collector of garbage, its own work, or others who had the processor.
const HELD = Number(process.env.JUDGE_TEST_HELD) || 0;
if (HELD) {
  const { PerformanceObserver, performance } = await import('node:perf_hooks'), { default: Database } = await import('better-sqlite3');
  const say = (what, ms, more) => process.stdout.write(`[held] ${new Date().toISOString().slice(11, 23)} ${what} ${ms.toFixed(0)} ms${more}\n`);
  const empty = new Database(':memory:'), { prototype } = empty.prepare('SELECT 1').constructor;
  const timed = (on, name, tell) => { const was = on[name]; on[name] = function (...args) { const from = performance.now(); try { return was.apply(this, args); } finally { const ms = performance.now() - from; if (ms > HELD / 2) say('a question to the database', ms, tell(this, args)); } }; };
  const file = (db) => (db?.name ?? '').split(/[\\/]/).pop();
  for (const name of ['run', 'get', 'all']) timed(prototype, name, (s) => `, ${file(s.database)}: ${s.source.replace(/\s+/g, ' ').slice(0, 90)}`);
  for (const name of ['exec', 'pragma']) timed(Database.prototype, name, (db, [sql]) => `, ${file(db)}: ${String(sql).replace(/\s+/g, ' ').slice(0, 60)}`);
  empty.close();
  new PerformanceObserver((list) => { for (const e of list.getEntries()) if (e.duration > HELD / 2) say('the collector', e.duration, `, kind ${e.detail?.kind}`); }).observe({ entryTypes: ['gc'] });
  let was = performance.now(), used = process.resourceUsage();
  setInterval(() => {
    const now = performance.now(), held = now - was - 5, at = process.resourceUsage();
    if (held > HELD) say('held up', held, `: its own processor time ${((at.userCPUTime - used.userCPUTime) / 1000).toFixed(0)} + ${((at.systemCPUTime - used.systemCPUTime) / 1000).toFixed(0)} ms, others went first ${at.involuntaryContextSwitches - used.involuntaryContextSwitches} times, waited by itself ${at.voluntaryContextSwitches - used.voluntaryContextSwitches}, written ${at.fsWrite - used.fsWrite}`);
    was = now; used = at;
  }, 5).unref();
}
// A full disk, for the file of the judge only, and a line for each try to write.
let full = false;
async function fullDisk(on) {
  if (!on || full) { full = on; return; }
  full = on;
  const { default: Database } = await import('better-sqlite3'), empty = new Database(':memory:'), { prototype } = empty.prepare('SELECT 1').constructor, { run } = prototype;
  empty.close();
  prototype.run = function (...args) {
    if (full && /judge\.db$/.test(this.database.name)) { console.log('[full]'); throw Object.assign(new Error('database or disk is full'), { code: 'SQLITE_FULL' }); }
    return run.apply(this, args);
  };
}
// Windows can't deliver SIGTERM to a child, so tests ask for a clean shutdown over IPC.
process.on('message', async (m) => {
  if (m === 'shutdown') process.emit('SIGTERM');
  if (m === 'restart') process.emit('SIGUSR2');         // scripts/care.sh: a restart that waits is coming
  // What a browser asks for that wants to be rid of everything, for the owner of this run. And an account the site's owner deletes.
  if (m?.forget) {
    const { runOf } = await import('../../services/judge/store.js'), { forgetVisitor } = await import('../../services/judge/index.js');
    forgetVisitor(runOf(m.forget).owner);
  }
  if (m?.full !== undefined) await fullDisk(m.full);
  if (m?.remove) (await import('../../services/player/store.js')).removeByOwner(m.remove);
});
