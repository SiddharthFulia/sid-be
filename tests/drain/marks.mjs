// Loaded before a program (node --import) by starts.mjs: writes down when each step of its start was reached, at once,
// because a program that hangs can't be asked later. Lines of MARKS: milliseconds since the process began, and what.
import childProcess from 'node:child_process';
import fs from 'node:fs';
import { createRequire, registerHooks, syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import { Worker, isMainThread } from 'node:worker_threads';

const to = process.env.MARKS, root = process.env.MARKS_ROOT;
if (isMainThread && to) {
  const file = fs.openSync(to, 'a'), mark = (what) => fs.writeSync(file, `${Math.round(performance.now())} ${what}\n`);
  mark('node runs');
  // Files: the first, the last, and each one that took long.
  let files = 0, told = false;
  registerHooks({
    load(url, context, next) {
      const from = performance.now(), got = next(url, context), ms = Math.round(performance.now() - from);
      files += 1;
      if (files === 1) mark('first file');
      if (ms > 300) mark(`slow file ${ms} ms ${url.split('/').slice(-3).join('/')}`);
      return got;
    },
  });
  // The database: the first pragma comes as soon as it is open.
  const Database = createRequire(path.join(root, 'package.json'))('better-sqlite3');
  for (const name of ['pragma', 'exec']) {
    const was = Database.prototype[name];
    Database.prototype[name] = function timed(...a) {
      if (!told) { told = true; mark(`${files} files loaded, database open`); }
      const from = performance.now();
      try { return was.apply(this, a); } finally {
        const ms = Math.round(performance.now() - from);
        if (/journal_mode/.test(a[0])) mark('WAL'); else if (ms > 300) mark(`slow ${name} ${ms} ms ${String(a[0]).trim().slice(0, 50).replace(/\s+/g, ' ')}`);
      }
    };
  }
  // What holds up everything while it runs.
  const { spawnSync } = childProcess;
  childProcess.spawnSync = (...a) => { const from = performance.now(), got = spawnSync(...a), ms = Math.round(performance.now() - from); if (ms > 100) mark(`slow spawnSync ${ms} ms ${a[0]}`); return got; };
  syncBuiltinESMExports();
  const { wait } = Atomics;
  Atomics.wait = (...a) => { const from = performance.now(), got = wait(...a), ms = Math.round(performance.now() - from); if (ms > 100) mark(`slow Atomics.wait ${ms} ms`); return got; };
  // A second thread asks the first one where it stands, when it is still at it after so long.
  const other = new Worker(`
    const { Session } = require('node:inspector'), fs = require('node:fs'), { workerData: { to, after } } = require('node:worker_threads');
    const say = (what) => fs.appendFileSync(to, '- ' + what + '\\n');
    setInterval(() => {}, 1000);                 // an open question alone does not keep this thread
    setTimeout(() => {
      if (/ up$/m.test(fs.readFileSync(to, 'utf8'))) return;
      const s = new Session(); s.connectToMainThread(); say('not up yet, asked where it stands');
      s.on('Debugger.paused', ({ params }) => {
        say('stands at ' + params.callFrames.slice(0, 14).map((f) => (f.functionName || '?') + ' ' + f.url.split('/').slice(-2).join('/') + ':' + (f.location.lineNumber + 1)).join(' < '));
        s.post('Debugger.resume', () => s.post('Debugger.disable'));
      });
      s.post('Debugger.enable');
      s.post('Runtime.evaluate', { expression: 'JSON.stringify(process.getActiveResourcesInfo())' }, (err, r) => { say('waits for ' + (err?.message ?? r?.result?.value)); });
      s.post('Debugger.pause');
    }, after);
  `, { eval: true, execArgv: [], env: {}, workerData: { to, after: Number(process.env.MARKS_ASK ?? 8000) } });
  other.unref();
  // Filled in by what the program itself says.
  const said = { 'SQLite: .*ready': 'tables ready', 'RabbitMQ ready': 'broker', [process.env.MARKS_UP]: 'up' };
  const { write } = process.stdout;
  process.stdout.write = function seen(text, ...more) { for (const [words, what] of Object.entries(said)) if (new RegExp(words).test(text)) { mark(what); delete said[words]; } return write.call(this, text, ...more); };
}
