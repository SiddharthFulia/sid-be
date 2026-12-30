// Where the room on the disk went, with an invented du and, where there is one, the real one.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { makeDiskUsage } from '../../services/admin/diskUsage.js';
import { signVaultToken } from '../../services/auth/vault.js';
import admin from '../../routes/admin/index.js';

const MB = 1024 * 1024; const GB = 1024 * MB;
const APP = '/home/u/site'; const HOME = '/home/u';
const FAKE = fileURLToPath(new URL('./fake-du.mjs', import.meta.url));
const sum = (r) => r.groups.reduce((n, g) => n + g.sizeBytes, 0);

const SIZES = [
  [900 * MB, `${APP}/data/sid.db`], [40 * MB, `${APP}/data/sid.db-wal`],
  [700 * MB, `${APP}/node_modules/big`], [800 * MB, `${APP}/node_modules`],
  [5 * GB, `${APP}/python/venv/lib`], [5 * GB, `${APP}/python/venv`],
  [3 * GB, `${HOME}/.cache/huggingface`], [2 * GB, `${HOME}/.cache/pip`], [100 * MB, `${HOME}/.cache`],
  [4 * GB, `${HOME}/.pm2/logs`], [10 * MB, `${APP}/data`], [60 * MB, APP],
  [2 * GB, `${HOME}/old copy.zip`], [2.5 * GB, HOME],
  [3 * GB, '/var/log'], [4096, '/var/lib/docker'], [6 * GB, '/usr'], [1 * GB, '/'],
];
const THERE = new Set([`${APP}/data/sid.db`, `${APP}/data/sid.db-wal`, `${APP}/node_modules`, `${APP}/python/venv`, `${HOME}/.cache/huggingface`, `${HOME}/.cache/pip`, `${HOME}/.cache`, `${HOME}/.pm2/logs`, `${APP}/data`, APP, HOME, '/var/log', '/var/lib/docker', '/usr', '/']);

// 44 GB, 36 GB of them used and 1 GB held back
const block = 4096; const blocks = (bytes) => Math.round(bytes / block);
const space = (used = 36 * GB) => async () => ({ bsize: block, blocks: blocks(44 * GB), bfree: blocks(44 * GB - used + GB), bavail: blocks(44 * GB - used) });
const stat = async (p) => {
  if (p === '/swapfile') return { dev: 7 };        // on another disk
  if (p === '/swap.img') throw Object.assign(new Error('no'), { code: 'EACCES' });
  if (!THERE.has(p)) throw Object.assign(new Error('no'), { code: 'ENOENT' });
  return { dev: 1 };
};

let n = 0;
function set(script, more = {}) {
  const file = path.resolve(`du-${++n}.json`);
  const says = (s) => fs.writeFileSync(file, JSON.stringify(s));
  says(script);
  const usage = makeDiskUsage({ platform: 'linux', app: APP, home: HOME, stat, statfs: space(), command: () => [process.execPath, FAKE, file], ...more });
  const runs = () => (fs.existsSync(`${file}.runs`) ? fs.readFileSync(`${file}.runs`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
  return { usage, says, runs };
}
const group = (r, id) => r.groups.find((g) => g.id === id);

test('the groups add up to what is used, largest first', async () => {
  const { usage, runs } = set({ out: SIZES });
  assert.equal(usage.usage().result, null);
  assert.ok(usage.measure().startedAt);
  await usage.done();
  const { result: r, startedAt, error } = usage.usage();
  assert.deepEqual([startedAt, error, r.complete], [null, null, true]);
  assert.equal(sum(r), 36 * GB);
  assert.deepEqual([r.totalBytes, r.usedBytes, r.freeBytes], [44 * GB, 36 * GB, 8 * GB]);
  assert.deepEqual(r.groups.map((g) => g.sizeBytes), r.groups.map((g) => g.sizeBytes).sort((a, b) => b - a));
  assert.equal(group(r, 'database').sizeBytes, 940 * MB);
  assert.equal(group(r, 'app').sizeBytes, 860 * MB);
  assert.equal(group(r, 'reserved').sizeBytes, 1 * GB);
  assert.ok(group(r, 'unassigned').sizeBytes > 0);
  assert.equal(group(r, 'snap'), undefined, 'what is not there has no line');
  assert.equal(group(r, 'swap').closed[0], '/swap.img');
  assert.deepEqual(group(r, 'home'), { id: 'home', kind: 'files', label: 'Other files in the home folder', note: group(r, 'home').note, canGo: false, paths: ['~'], sizeBytes: 2.5 * GB, closed: [], measured: true, parts: [{ path: null, count: 1, sizeBytes: 2 * GB }] });
  assert.deepEqual(group(r, 'caches').parts, [{ path: '~/.cache/pip', sizeBytes: 2 * GB }, { path: '~/.cache', sizeBytes: 100 * MB }]);
  assert.deepEqual(r.groups.filter((g) => g.canGo).map((g) => g.id).sort(), ['caches', 'pm2-logs', 'system-logs']);
  assert.equal(r.canGoBytes, 9 * GB + 100 * MB);
  for (const g of r.groups) assert.match(g.note, g.canGo ? /can be deleted/i : /^(Stays|Look first)\b/, g.id);

  // Fixed arguments, an inner folder before its outer one, no passwords in its surroundings.
  const [{ args, env }] = runs();
  assert.deepEqual(args.slice(0, 6), ['-x', '-0', '-a', '-d1', '-B1', '--']);
  const paths = args.slice(6);
  assert.deepEqual([...paths].sort(), [...THERE].sort());
  for (const [i, p] of paths.entries()) assert.ok(!paths.slice(i + 1).some((q) => q.startsWith(p === '/' ? '/' : `${p}/`)), `${p} comes too early`);
  assert.ok(!env.some((k) => /key|token|secret|password/i.test(k)));
});

test('folders that may not be read are named', async () => {
  const { usage } = set({ out: SIZES, err: ["du: cannot read directory '/var/lib/docker': Permission denied", "du: cannot read directory '/root': Permission denied", "du: cannot access '/tmp/gone': No such file or directory"] });
  usage.measure(); await usage.done();
  const { result: r } = usage.usage();
  assert.deepEqual([r.unreadable, r.unreadableCount], [['/swap.img', '/var/lib/docker', '/root'].map((p) => ({ path: p, inside: 0 })), 3]);
  assert.deepEqual(group(r, 'docker').closed, ['/var/lib/docker']);
  assert.equal(sum(r), r.usedBytes);
});

test('names that people gave are counted, never shown', async () => {
  const closed = (...names) => names.map((name) => `du: cannot read directory ${name}: Permission denied`);
  const { usage } = set({
    out: [[300 * MB, `${APP}/data/My private film.mp4`], [200 * MB, `${APP}/data/private-2.mp4`], [2 * GB, '/var/log/journal'], [80 * MB, '/var/log/private-app.log'], ...SIZES],
    err: [...closed(`'${HOME}/private letters'`, `'${HOME}/private/more'`, `"${HOME}/it's private"`, "'/tmp/systemd-private-1'", "'/srv/private site'", "'/root'"), `du: cannot access '${HOME}/private key.pem': Permission denied`, `du: WARNING: '${HOME}/private loop'`],
  });
  usage.measure(); await usage.done();
  const { result: r } = usage.usage();
  assert.deepEqual(group(r, 'data').parts, [{ path: null, count: 2, sizeBytes: 500 * MB }]);
  assert.deepEqual(group(r, 'system-logs').parts, [{ path: '/var/log/journal', sizeBytes: 2 * GB }, { path: null, count: 1, sizeBytes: 80 * MB }]);
  assert.deepEqual(r.unreadable, [{ path: '/swap.img', inside: 0 }, { path: '~', inside: 4 }, { path: '/tmp', inside: 1 }, { path: '/srv', inside: 1 }, { path: '/root', inside: 0 }]);
  assert.equal(r.unreadableCount, 8);
  assert.ok(!/private|old copy/i.test(JSON.stringify(usage.usage())));
});

test('nothing but `again` of a request counts, and du gets the same words each time', async () => {
  const { usage, runs } = set({ out: SIZES });
  usage.measure(); await usage.done();
  usage.measure({ again: true, paths: ['/etc; id'], app: '$(id)', home: '/root', command: ['id'], limitMs: 1 }); await usage.done();
  const [first, second] = runs();
  assert.deepEqual(second.args, first.args);
});

test('twenty presses at once start one du', async () => {
  const { usage, runs } = set({ out: SIZES });
  const answers = Array.from({ length: 20 }, () => usage.measure({ again: true }));
  assert.equal(new Set(answers.map((a) => a.startedAt)).size, 1);
  await usage.done();
  assert.equal(runs().length, 1);
});

test('when the time is up, du ends and what it said so far counts', async () => {
  const { usage, runs } = set({ out: SIZES.slice(0, 7), hang: true }, { limitMs: 2500 });
  usage.measure(); await usage.done();
  const { result: r, error } = usage.usage();
  assert.deepEqual([error, r.complete], [null, false]);
  assert.equal(group(r, 'python').sizeBytes, 5 * GB);
  assert.deepEqual([group(r, 'python').measured, group(r, 'programs').measured], [true, false]);
  assert.equal(sum(r), 36 * GB);
  assert.throws(() => process.kill(runs()[0].pid, 0));
});

test('never two at once, and a fresh result is kept for 15 minutes', async () => {
  let clock = Date.parse('2026-12-30T10:00:00Z');
  const { usage, runs } = set({ out: SIZES }, { now: () => clock });
  usage.measure(); usage.measure(); usage.measure({ again: true });
  await usage.done();
  assert.equal(runs().length, 1);
  clock += 14 * 60_000;
  assert.equal(usage.measure().startedAt, null);
  assert.equal(usage.usage().result.measuredAt, '2026-12-30T10:00:00.000Z');
  usage.measure({ again: true });
  assert.ok(usage.usage().result, 'the old result stays while a new one is made');
  await usage.done();
  assert.equal(runs().length, 2);
  clock += 16 * 60_000;
  usage.measure(); await usage.done();
  assert.equal(runs().length, 3);
});

test('a du that fails says so and keeps the last result', async () => {
  const { usage, says } = set({ out: SIZES });
  usage.measure(); await usage.done();
  const before = usage.usage().result;
  says({ out: [], err: ['du: unknown option'] });
  usage.measure({ again: true }); await usage.done();
  assert.deepEqual(usage.usage(), { supported: true, startedAt: null, error: 'The disk could not be measured just now. Try again in a minute.', result: before });
  const none = set({}, { command: () => ['no-such-program'] }).usage;
  none.measure(); await none.done();
  assert.match(none.usage().error, /could not be measured/);
});

test('files that vanish during the measurement do not break the sum', async () => {
  const { usage } = set({ out: SIZES }, { statfs: space(20 * GB) });
  usage.measure(); await usage.done();
  const { result: r } = usage.usage();
  assert.equal(group(r, 'unassigned').sizeBytes, 0);
  assert.deepEqual([sum(r), r.usedBytes + r.freeBytes], [r.usedBytes, r.totalBytes]);
});

test('other systems say that they cannot be measured', () => {
  const { usage, runs } = set({ out: SIZES }, { platform: 'win32' });
  assert.deepEqual(usage.measure({ again: true }), { supported: false, startedAt: null, error: null, result: null });
  assert.equal(runs().length, 0);
});

const real = ['du', 'C:/Program Files/Git/usr/bin/du.exe'].find((bin) => /GNU coreutils/.test(spawnSync(bin, ['--version'], { encoding: 'utf8' }).stdout));
test('the real du counts nothing twice', { skip: !real && 'no GNU du here' }, async () => {
  const root = path.resolve('disk').replace(/\\/g, '/');
  const make = (name, mb) => { fs.mkdirSync(path.dirname(`${root}/${name}`), { recursive: true }); fs.writeFileSync(`${root}/${name}`, Buffer.alloc(mb * MB, 1)); };
  make('home/.cache/huggingface/m', 3); make('home/.cache/pip/p', 2); make('home/site/data/sid.db', 1); make('home/site/node_modules/x/y', 2); make('home/notes', 1); make('home/.pm2/logs/l', 4);
  const own = (id, ...paths) => ({ id, kind: 'app', label: id, note: '', paths: paths.map((p) => `${root}/${p}`) });
  const usage = makeDiskUsage({
    platform: 'linux', app: `${root}/home/site`, home: `${root}/home`, command: () => [real], statfs: space(),
    groups: [own('home', 'home'), own('app', 'home/site'), own('cache', 'home/.cache'), own('models', 'home/.cache/huggingface'), own('db', 'home/site/data/sid.db'), own('packages', 'home/site/node_modules'), own('logs', 'home/.pm2/logs')],
  });
  usage.measure(); await usage.done();
  const r = usage.usage().result;
  const mb = Object.fromEntries(r.groups.map((g) => [g.id, Math.round(g.sizeBytes / MB)]));
  assert.deepEqual({ ...mb, unassigned: 0, reserved: 0 }, { home: 1, app: 0, cache: 2, models: 3, db: 1, packages: 2, logs: 4, unassigned: 0, reserved: 0 });
  assert.equal(sum(r), r.usedBytes);
});

test('the routes need the login, and nothing of a request reaches du', async () => {
  const app = express(); app.use(express.json()); app.use(admin);
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  after(() => server.close());
  const ask = (method, url, headers = {}, body) => fetch(`http://127.0.0.1:${server.address().port}/admin/disk-stats${url}`, { method, headers: { 'content-type': 'application/json', ...headers }, body });
  assert.equal((await ask('GET', '')).status, 401);
  assert.equal((await ask('POST', '/measure', {}, '{}')).status, 401);
  const login = { authorization: `Bearer ${signVaultToken()}` };
  const { data } = await (await ask('GET', '', login)).json();
  assert.equal(data.disk.usedBytes + data.disk.freeBytes, data.disk.totalBytes);
  assert.deepEqual(Object.keys(data).sort(), ['buckets', 'disk', 'domains', 'trackedBytes', 'usage']);
  assert.deepEqual(data.usage, { supported: process.platform === 'linux', startedAt: null, error: null, result: null });
  if (process.platform !== 'linux') assert.deepEqual((await (await ask('POST', '/measure', login, '{"again":true,"paths":["/etc"]}')).json()).data, data.usage);
});
