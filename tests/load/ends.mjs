// Does a process ever end without a word? Each line here starts many processes, one after the other or a few at once, and
// says how every one that did not end well ended: code, signal, and the last it said.
//
//   node tests/load/ends.mjs threads      1,000 passwords hashed in threads, ten in each process, two at a time (services/player/hash.js)
//   node tests/load/ends.mjs pool         the same 1,000 with crypto.scrypt(), as the server does it today
//   node tests/load/ends.mjs starts       1,000 threads of helpers/side.js started and ended, without any hashing
//   node tests/load/ends.mjs folder ml    every test file of a folder in a process of its own
//
//   TIMES=1000   AT_ONCE=4   AGAIN=1 (each file of a folder so often)
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ME = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(ME), '../..'), EACH = 10, COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 2 ** 26 };
const [, , what, more] = process.argv, TIMES = Number(process.env.TIMES || 1000), AT_ONCE = Number(process.env.AT_ONCE || 4), AGAIN = Number(process.env.AGAIN || 1);

// ── One of the processes ────────────────────────────────────────

const inside = {
  async hashes(scrypt) {
    const salt = Buffer.alloc(16, 7), words = Array.from({ length: EACH }, (_, i) => `a long enough password ${i}`);
    let next = 0;
    const got = []; await Promise.all([0, 1].map(async () => { while (next < EACH) { const i = next; next += 1; got[i] = await scrypt(words[i], salt, 32, COST); } }));
    words.forEach((w, i) => { if (!crypto.timingSafeEqual(got[i], crypto.scryptSync(w, salt, 32, COST))) throw new Error(`hash ${i} is another one`); });
  },
  async threads() { const { hasher } = await import('../../services/player/hash.js'); await inside.hashes(hasher.scrypt); },
  pool: () => inside.hashes((...a) => new Promise((done, fail) => { crypto.scrypt(...a, (err, hash) => (err ? fail(err) : done(hash))); })),
  async starts() {
    const { Side } = await import('../../helpers/side.js');
    for (let i = 0; i < EACH; i += 2) await Promise.all([0, 1].map(async (k) => { const s = new Side('../tests/load/sideJobs.mjs'); if (await s.run('add', [i, k]) !== i + k) throw new Error('a wrong sum'); const { thread } = s, over = new Promise((r) => { thread.once('exit', r); }); s.end(); const code = await over; if (code) throw new Error(`a thread ended with ${code}`); }));
  },
};
// Threads that have nothing to do don't keep a process alive, so this does.
if (process.env.ENDS_INSIDE) { setInterval(() => {}, 1000); await inside[process.env.ENDS_INSIDE](); process.exit(0); }

// ── All of them ─────────────────────────────────────────────────

const list = what === 'folder' ? fs.readdirSync(path.join(ROOT, 'tests', more)).filter((f) => f.endsWith('.test.mjs')).flatMap((f) => Array(AGAIN).fill(path.join('tests', more, f))) : inside[what] && what !== 'hashes' ? Array.from({ length: Math.ceil(TIMES / EACH) }, (_, i) => `${what} ${i * EACH + 1} to ${(i + 1) * EACH}`) : null;
if (!list?.length) { console.log('threads, pool, starts, or folder <name>'); process.exit(2); }
const all = list.length, bad = [], sums = { pass: 0, fail: 0, skipped: 0 }, from = Date.now();
await Promise.all(Array.from({ length: Math.min(AT_ONCE, all) }, async () => {
  while (list.length) {
    const name = list.shift(), test = what === 'folder', begun = Date.now();
    await new Promise((done) => {
      const child = spawn(process.execPath, test ? ['--test', '--test-force-exit', '--test-reporter=tap', name] : [ME], { cwd: ROOT, env: { ...process.env, ...(!test && { ENDS_INSIDE: what }) }, stdio: ['ignore', 'pipe', 'pipe'] });
      let text = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { text = (text + d).slice(-400_000); });
      child.on('close', (code, signal) => {
        for (const k in sums) sums[k] += Number(new RegExp(`^# ${k} (\\d+)`, 'm').exec(text)?.[1] ?? 0);
        // A file that ends before its tests do says so itself: node --test writes its code and signal.
        const own = [...text.matchAll(/^\s*(exitCode|signal): (.+)$/gm)].map((m) => `${m[1]} ${m[2]}`).join(', ');
        if (test) console.log(`${code === 0 ? 'ok ' : 'RED'} ${name}: code ${code}, signal ${signal}${own ? `, the file itself: ${own}` : ''}, ${Math.round((Date.now() - begun) / 1000)} s`);
        if (code !== 0) { bad.push(name); console.log(`--- ${name} ended with code ${code}, signal ${signal}, and said last:\n${(test ? text.split('\n').filter((l) => !/INFO|added column/.test(l)).join('\n').split(/^(?=not ok)/m).slice(1).map((p) => p.slice(0, 1800)).join('\n') || text.slice(-1500) : text.slice(-1500)) || '(nothing)'}`); }
        done();
      });
    });
  }
}));
console.log(`\n${what}${more ? ` ${more}` : ''}: ${all} processes, ${bad.length} did not end well${what === 'folder' ? `. Tests: ${sums.pass} passed, ${sums.fail} failed, ${sums.skipped} skipped` : ` (${all * EACH} times)`}, ${Math.round((Date.now() - from) / 1000)} s`);
process.exit(bad.length ? 1 : 0);
