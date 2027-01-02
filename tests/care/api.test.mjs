// The API of the settings in front of the real script on a made-up server.
process.env.VAULT_PASSWORD = 'the password';
process.env.VAULT_JWT_SECRET = 'for the tests';
process.env.ROOMS = 'off';
process.env.PATIENT_ANSWER_MS = '600000';      // on a busy computer each answer keeps its status: patient.test.mjs has the other ones
await import('../ownFolder.mjs');
const { default: test, after } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { spawnSync } = await import('node:child_process');
const { default: express } = await import('express');
const { default: jwt } = await import('jsonwebtoken');
const { BASH, JOB_MS } = await import('./box.mjs');
const { furnish } = await import('./furnished.mjs');

const b = furnish();
const { push, head } = b.git();
const first = head(), second = push({ 'a.txt': 'new' }, 'Something newer');      // before anybody asks: the answer of GitHub is kept for five minutes
const site = await b.api();
fs.rmSync(b.at(`${b.app}/data/sid.db`), { force: true });
const own = process.cwd();
process.chdir(b.at(b.app));
Object.assign(process.env, b.env, { CARE_BASH: BASH });
const { default: admin } = await import('../../routes/admin/index.js');
const { readBody } = await import('../../controllers/care/index.js');
const { makeKeys } = await import('../../services/care/key.js');
const { openJob, closeStreams } = await import('../../services/care/jobs.js');
const { signVaultToken } = await import('../../services/auth/vault.js');

const app = express();
app.use('/api/admin/care', readBody);
app.use('/api', admin);
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => { server.once('listening', r); });
after(() => { closeStreams(); site.close(); server.close(); server.closeAllConnections(); process.chdir(own); });
const base = `http://127.0.0.1:${server.address().port}/api/admin/care`;
const token = signVaultToken();
/** What a page says of itself with a press: when it has looked. */
const shownNow = () => ({ lookedAt: new Date().toISOString() });
const call = async (path = '', { body, key, login = token, method = body === undefined ? 'GET' : 'POST', headers = {} } = {}) => {
  const res = await fetch(base + path, { method, headers: { ...(login && { authorization: `Bearer ${login}` }), ...(key && { 'x-care-key': key }), ...(body !== undefined && { 'content-type': 'application/json' }), ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { ...(await res.json()), status: res.status, headers: res.headers };
};
const events = async (id, after_ = '') => {
  const res = await fetch(`${base}/jobs/${id}/events${after_ && `?after=${after_}`}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(JOB_MS) });
  const text = await res.text().catch((err) => { throw new Error(`no end of it (${err.name}): ${fs.readFileSync(b.file(id), 'utf8')}`); });
  return { headers: res.headers, text, lines: text.split('\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6))) };
};
let key;

test('nothing of it without the login of the vault', async () => {
  for (const [path, body] of [[''], ['/jobs'], ['/jobs/x/events'], ['/open', { password: 'the password' }], ['/home'], ['/judge'], ['/jobs', { kind: 'clean', ids: ['pip-cache'] }]]) {
    assert.equal((await call(path, { body, login: null })).status, 401, path);
  }
});

test('what the page gets', async () => {
  const { status, data, headers } = await call();
  assert.equal(status, 200);
  assert.equal(headers.get('cache-control'), 'no-store');
  assert.deepEqual([data.supported, data.why, data.root, data.busy, data.playing, data.bootsByItself, data.open], [true, null, true, null, null, true, null]);
  assert.ok(data.disk.freeBytes > 0 && data.disk.freeBytes < data.disk.sizeBytes);
  assert.deepEqual(data.processes.map((p) => p.name), ['sid-be', 'sid-be-consumer', 'sid-be-editor', 'face-service']);
  assert.deepEqual(Object.keys(data.processes[0]).sort(), ['cpu', 'memory', 'name', 'restarts', 'since', 'status']);
  assert.ok(data.items.every((i) => i.label && typeof i.can === 'boolean' && (i.can ? i.why === null : i.why.length > 5) && i.command === null));
  assert.equal(data.items.find((i) => i.id === 'pip-cache').sizeBytes, null);      // the disk was not measured yet
  assert.ok(!JSON.stringify(data).includes('never-show-this'));
});

test('the second key: a wrong password, a good one, another login, and its end', async () => {
  const order = { kind: 'clean', ids: ['site-logs'], ...shownNow() };
  assert.deepEqual([(await call('/jobs', { body: order })).status, (await call('/jobs', { body: order, key: 'x'.repeat(43) })).code], [403, 'CARE_KEY']);
  const wrong = await call('/open', { body: { password: 'no' } });
  assert.deepEqual([wrong.status, wrong.code], [403, 'WRONG_PASSWORD']);
  for (const body of [{}, [], { password: { $ne: 1 } }]) assert.equal((await call('/open', { body })).status, 403);
  const { data } = await call('/open', { body: { password: 'the password' } });
  assert.match(data.key, /^[\w-]{43}$/);
  assert.ok(Math.abs(Date.parse(data.until) - Date.now() - 15 * 60_000) < 5000);
  key = data.key;
  assert.equal((await call('', { key })).data.open, data.until);
  // Two logins within one second are the same text, so this one is from a minute ago.
  const other = jwt.sign({ scope: 'vault', iat: Math.floor(Date.now() / 1000) - 60 }, process.env.VAULT_JWT_SECRET, { expiresIn: '30d' });
  const seen = await call('', { key, login: other });
  assert.deepEqual([seen.status, seen.data.open], [200, null]);

  let now = 1000;
  const keys = makeKeys({ now: () => now });
  const req = { headers: { authorization: 'Bearer x' }, body: { password: 'the password' }, socket: { remoteAddress: '127.0.0.1' }, ip: '127.0.0.1' };
  let sent;
  const res = { status() { return this; }, json(x) { sent = x; return this; }, setHeader() {} };
  await keys.postOpen(req, res);
  req.headers['x-care-key'] = sent.data.key;
  assert.equal(keys.until(req), new Date(now + 15 * 60_000).toISOString());
  now += 15 * 60_000;
  assert.equal(keys.until(req), null);
  for (let i = 0; i < 6; i++) await keys.postOpen({ ...req, body: { password: 'no' }, headers: { ...req.headers, 'x-forwarded-for': `1.2.3.${i}` } }, res);      // eslint-disable-line no-await-in-loop
  assert.equal(sent.code, 'TOO_MANY');
  assert.ok(sent.retryAfterMs > 1000);
});

test('an order that is not on the list is refused before anything runs', async () => {
  // What nobody uses may be looked at meanwhile, and that asks programs too. So it is the jobs that count.
  const jobs = () => b.all().filter((p) => /data\/care\/[^/]+\.jsonl$/.test(p)).length, before = jobs();
  for (const body of [{}, [], 'x', null, { kind: 'rm' }, { kind: '__proto__' }, { kind: 'toString' }, { kind: 'clean' }, { kind: 'clean', ids: [] }, { kind: 'clean', ids: 'pip-cache' }, { kind: 'clean', ids: ['pip-cache', 'pip-cache'] },
    { kind: 'clean', ids: ['../../etc'] }, { kind: 'clean', ids: ['--force'] }, { kind: 'clean', ids: [['pip-cache']] }, { kind: 'clean', ids: [1] }, { kind: 'clean', ids: ['constructor'] }, { kind: 'restart' }, { kind: 'restart', ids: ['sshd'] }, { kind: 'restart', ids: ['sid-be', 'face-service'] }, { kind: 'deploy', ids: ['x'] }, { kind: 'deploy', again: 'yes' },
    { kind: 'trash', ids: ['notes'] }, { kind: 'trash', ids: ['../notes'] }, { kind: 'untrash', ids: [] }, { kind: 'empty-trash', ids: ['x'] }, { kind: 'clean', ids: ['pip-cache'], mode: 'x' }, { kind: 'clean', ids: ['pip-cache'], mode: 'force' }, { kind: 'deploy', mode: 'force' }]) {
    assert.equal((await call('/jobs', { body, key })).status, 400, JSON.stringify(body));      // eslint-disable-line no-await-in-loop
  }
  assert.equal((await call('/jobs', { body: { kind: 'clean', ids: ['x'.repeat(20_000)] }, key })).status, 413);
  // A page that says nothing of what it has shown has to be loaded again first.
  for (const body of [{ kind: 'clean', ids: ['site-logs'] }, { kind: 'empty-trash' }]) {
    const { status, code, message } = await call('/jobs', { body, key });      // eslint-disable-line no-await-in-loop
    assert.deepEqual([status, code, message], [400, 'OLD_LOOK', 'This page does not say what it has shown. Load it again, then press again.']);
  }
  assert.equal(jobs(), before);
});

test('a job: 202 once and 409 for the other, its lines, its end, and the list', async () => {
  b.tool('apt-get', `[[ $1 == clean ]] && sleep 3 && rm -f "${b.R}"/var/cache/apt/archives/*.deb`);      // so that it is at work when the other one comes
  const two = await Promise.all([1, 2].map(() => call('/jobs', { body: { kind: 'clean', ids: ['site-logs', 'apt-cache'], ...shownNow() }, key })));
  const [good, busy] = two.sort((x, y) => x.status - y.status);
  assert.deepEqual([good.status, busy.status, busy.code], [202, 409, 'BUSY']);
  const { job } = good.data;
  assert.equal(busy.data.job.id, job.id);
  assert.deepEqual([job.kind, job.ids, job.end, job.endedAt], ['clean', ['site-logs', 'apt-cache'], null, null]);
  const { headers, lines, text } = await events(job.id);
  assert.match(headers.get('content-type'), /^text\/event-stream/);
  assert.equal(headers.get('x-accel-buffering'), 'no');
  assert.deepEqual(lines.map((l) => l.n), lines.map((_, i) => i + 1));
  assert.deepEqual([lines[0].step, lines.at(-1).end, lines.at(-1).code], ['start', 'done', null]);
  assert.ok(text.includes(`id: ${lines.length}\ndata: {"n":${lines.length},`) && !text.includes('event:'));
  assert.deepEqual((await events(job.id, 2)).lines.map((l) => l.n), lines.slice(2).map((l) => l.n));
  assert.deepEqual((await events(job.id, 999)).lines.map((l) => l.n), [lines.length]);
  assert.equal((await events(job.id, 'x')).lines.length, lines.length);
  const { data } = await call('/jobs');
  assert.deepEqual([data.jobs[0].id, data.jobs[0].end, data.jobs[0].freedBytes], [job.id, 'done', lines.at(-1).freedBytes]);
});

test('a job that ended while the second order came is not done twice, one that had ended before is not in the way', async () => {
  const count = () => fs.readdirSync(b.at(`${b.app}/data/care`)).filter((n) => n.endsWith('.jsonl')).length;
  // The lock is held for a job whose last line is written: in an hour, as seen from the order, and an hour ago.
  const held = async (id, end) => {
    fs.writeFileSync(b.file(id), `{"at":"2020-01-03T00:00:00.000Z","step":"start","say":"x","kind":"clean","ids":["pip-cache"],"by":"script"}\n{"at":"${new Date(end).toISOString()}","end":"done","freedBytes":5,"code":null,"say":"y"}\n`);
    fs.rmSync(b.at('/let-go'), { force: true });
    b.bash(`PATH="$R/bin:$PATH"; cd "$R/home/ubuntu/sid-be/data/care" && exec 9>>lock; flock -w 60 9 && rm -f at-work.* && : >"at-work.${id}" && : >"$R/held"; for i in {1..600}; do [[ -e "$R/let-go" ]] && break; sleep 0.1; done; rm -f "$R/held"`);
    for (let i = 0; i < 600 && !b.there('/held'); i++) await new Promise((r) => { setTimeout(r, 50); });      // eslint-disable-line no-await-in-loop
    assert.ok(b.there('/held'));
  };
  const order = { body: { kind: 'clean', ids: ['site-logs'], ...shownNow() }, key };
  const quick = '20200103T000000000Z-clean-00000000', old = '20200103T000000001Z-clean-00000000';
  await held(quick, Date.now() + 3600_000);
  const before = count(), second = await call('/jobs', order);
  assert.deepEqual([second.status, second.code, second.data.job.id, second.data.job.end, count()], [409, 'BUSY', quick, 'done', before]);
  b.put('/let-go');
  while (b.there('/held')) await new Promise((r) => { setTimeout(r, 50); });         // eslint-disable-line no-await-in-loop
  await held(old, Date.now() - 3600_000);
  const coming = call('/jobs', order);
  b.put('/let-go');
  const { status, data } = await coming;
  assert.deepEqual([status, data.job.kind], [202, 'clean']);
  await events(data.job.id);
  for (const id of [quick, old]) fs.rmSync(b.file(id));
});

test('a job that was cut off is over, and a number of a process is not believed', async () => {
  const id = '20200101T000000000Z-clean-00000000';
  fs.writeFileSync(b.file(id), '{"at":"2020-01-01T00:00:00.000Z","step":"start","say":"Cleaning begins.","kind":"clean","ids":["pip-cache"],"by":"script"}\n{"at":"2020-01-01T00:00:01.000Z","step":"pi');
  fs.writeFileSync(b.at(`${b.app}/data/care/at-work.${id}`), '');
  const { lines } = await events(id);
  assert.deepEqual(lines.map((l) => [l.n, l.code]), [[1, undefined], [2, 'DIED']]);
  assert.equal((await call()).data.busy, null);
  const job = (await call('/jobs')).data.jobs.at(-1);
  assert.deepEqual([job.id, job.end, job.code, job.freedBytes, job.endedAt], [id, 'failed', 'DIED', null, '2020-01-01T00:00:00.000Z']);
  for (const no of ['20200101T000000000Z-clean-00000001', '..%2F..%2Fsid', 'x']) assert.equal((await call(`/jobs/${no}/events`)).code, 'NO_JOB');
});

test('a job the API does itself is in the same list and the same stream', async () => {
  const job = openJob({ kind: 'pc', ids: ['worker'], do: 'stop', mode: 'force', say: 'The PC is told.' });
  const all = events(job.job.id);
  job.line({ step: 'affected', say: 'Two things run.', items: [{ id: 'a' }] });
  setTimeout(() => job.end('failed', { code: 'NO_WORD', say: 'It said nothing.' }), 600);
  const { lines } = await all;
  assert.deepEqual(lines.map((l) => [l.n, l.step ?? l.end]), [[1, 'start'], [2, 'affected'], [3, 'failed']]);
  assert.deepEqual(lines[1].items, [{ id: 'a' }]);
  const shown = (await call('/jobs')).data.jobs[0];
  assert.deepEqual([shown.kind, shown.do, shown.mode, shown.code, shown.say], ['pc', 'stop', 'force', 'NO_WORD', 'It said nothing.']);
  job.line({ step: 'late', say: 'no' });
  assert.equal((await events(job.job.id)).lines.length, 3);
});

test('restart and deploy, and the version the page shows', async () => {
  let data;
  for (let i = 0; i < 40 && !data?.version?.newest; i++) { await new Promise((r) => { setTimeout(r, 500); }); ({ data } = await call()); }      // eslint-disable-line no-await-in-loop
  assert.deepEqual([first.startsWith(data.version.id), second.startsWith(data.version.newest.id), data.version.newest.title, data.version.newest.behind], [true, true, 'Something newer', 1]);
  const ended = async (body) => { const { data: { job } } = await call('/jobs', { body, key }); return (await events(job.id)).lines.at(-1); };
  const one = b.programs();
  assert.equal((await ended({ kind: 'restart', ids: ['sid-be-consumer'] })).end, 'done');
  assert.deepEqual(b.programs().map((p, i) => p.pid !== one[i].pid), [false, true, false, false]);
  assert.equal((await ended({ kind: 'deploy' })).end, 'done');
  assert.equal(head(), second);
  const after_ = (await call()).data;
  assert.ok(second.startsWith(after_.version.id));
  assert.equal((await ended({ kind: 'deploy' })).code, 'NOTHING_NEW');
});

test('the names in the home folder need the second key, and no job carries them', async () => {
  if (process.platform === 'win32') b.put('/bin/find', '#!/usr/bin/env bash\nexec /usr/bin/find "${@//%A@/%T@}"\n', { mode: 0o755 });      // there a look changes the time of reading
  const one = b.at(`${b.home}/old things/one`), ago = new Date(Date.now() - 100 * 86_400_000);
  b.put(`${b.home}/old things/one`, 300_000); fs.utimesSync(one, ago, ago);
  assert.deepEqual([(await call('/home')).code, (await call('/home', { key: 'no' })).code], ['CARE_KEY', 'CARE_KEY']);
  const look = async () => (await call('/home', { key })).data;
  const on = ({ lookedAt, items }) => ({ lookedAt, shown: Object.fromEntries(items.map((i) => [i.key, { verdict: i.advice.verdict, lastUsedAt: i.advice.lastUsedAt }])) });
  const list = await look(), thing = list.items.find((i) => i.name === 'old things');
  assert.ok(Math.abs(Date.parse(list.lookedAt) - Date.now()) < 60_000);
  assert.deepEqual([thing.folder, thing.can, thing.why, thing.sizeBytes >= 300_000], [true, true, null, true]);
  const ended = async (body) => { const { data: { job } } = await call('/jobs', { body, key }); const all = await events(job.id); assert.ok(!all.text.includes('old things')); return all.lines.at(-1); };
  fs.writeFileSync(one, 'somebody has written something new');
  const no = await ended({ kind: 'trash', ids: [thing.key], ...on(list) });
  assert.deepEqual([no.end, no.code, no.used, no.say], ['failed', 'REFUSED', true, 'It was used after this page has shown it, so it stays. Look at it again, then you can press again.']);
  assert.deepEqual((await call('/jobs')).data.jobs.filter((j) => 'used' in j).map((j) => [j.kind, j.code, j.used]), [['trash', 'REFUSED', true]]);      // the list of the last jobs says it too
  // A use in the same second as the look counts as later. A timer may end a millisecond before its time, so the clock itself is asked.
  const clock = () => Math.floor(Date.now() / 1000);
  for (const used = clock(); clock() === used;) await new Promise((r) => { setTimeout(r, 20); });      // eslint-disable-line no-await-in-loop
  assert.equal((await ended({ kind: 'trash', ids: [thing.key], ...on(await look()) })).end, 'done');
  const [lying] = (await look()).trash;
  assert.deepEqual([lying.name, b.there(`${b.home}/old things`)], ['old things', false]);
  assert.equal((await ended({ kind: 'untrash', ids: [lying.key] })).end, 'done');
  assert.ok(b.there(`${b.home}/old things/one`));
});

test('a job that broke off says what its last line has laid down for that', async () => {
  const id = '20200102T000000000Z-pc-00000000';
  fs.writeFileSync(b.file(id), ['{"at":"2020-01-02T00:00:00.000Z","step":"start","say":"x","kind":"pc","ids":["sound"],"by":"api","died":"The PC never got it."}', '{"at":"2020-01-02T00:00:01.000Z","step":"sent","say":"The PC has it.","died":"The PC has it, what it did is not known."}', '{"at":"2020-01-02T00:00:02.000Z","step":"more","say":"y"}', ''].join('\n'));
  const { lines, text } = await events(id);
  assert.deepEqual([lines.at(-1).code, lines.at(-1).say], ['DIED', 'The PC has it, what it did is not known.']);
  assert.ok(!text.includes('died"'));
});

test('a restart by force, and one that waits and is forced then', async () => {
  const told = () => b.calls().filter((c) => c.startsWith('kill ')).map((c) => c.split(' ')[1]);
  for (const p of b.programs()) b.process(p.pid, ['node', p.name]);
  const { data: { job } } = await call('/jobs', { body: { kind: 'restart', ids: ['sid-be-editor'], mode: 'force' }, key });
  assert.equal(job.mode, 'force');
  assert.equal((await events(job.id)).lines.at(-1).end, 'done');
  assert.deepEqual(told(), ['-STOP', '-KILL', '-KILL']);
  assert.deepEqual([(await call(`/jobs/${job.id}/force`, { body: {}, key })).code, (await call('/jobs/x/force', { body: {}, key })).code, (await call(`/jobs/${job.id}/force`, { body: {} })).code], ['TOO_LATE', 'NO_JOB', 'CARE_KEY']);

  b.put('/takes-part'); b.put('/left', '3');
  const { pid } = b.programs().find((p) => p.name === 'sid-be-consumer');
  b.process(pid, ['node', 'sid-be-consumer']);
  b.put(`${b.app}/data/care/process-sid-be-consumer.json`, JSON.stringify({ pid, since: 'x', ending: false }));
  const waits = (await call('/jobs', { body: { kind: 'restart', ids: ['sid-be-consumer'] }, key })).data.job;
  let answer;
  for (let i = 0; i < 100 && answer?.status !== 202; i++) { await new Promise((r) => { setTimeout(r, 200); }); answer = await call(`/jobs/${waits.id}/force`, { body: {}, key }); }      // eslint-disable-line no-await-in-loop
  assert.equal(answer.data.job.id, waits.id);
  const { lines } = await events(waits.id);
  assert.deepEqual([lines.at(-1).end, lines.some((l) => l.step === 'force')], ['done', true]);
  assert.deepEqual(told().slice(3), ['-USR2', '-STOP', '-KILL', '-KILL']);
});

test('by force, with one that was stopped on purpose: no list is written for it', async () => {
  const care = `${b.app}/data/care`, was = fs.readFileSync(b.at('/pm2.json'), 'utf8');
  for (const p of b.programs()) b.process(p.pid, ['node', p.name]);
  const gone = spawnSync(process.execPath, ['-e', '']).pid;
  for (const [n, pid] of [['sid-be', process.pid], ['sid-be-consumer', process.pid], ['sid-be-editor', gone]]) b.put(`${care}/process-${n}.json`, JSON.stringify({ pid, since: 'x', ending: false }));
  const seen = new Set(), look = setInterval(() => { for (const n of fs.readdirSync(b.at(care))) if (n.startsWith('affected-')) seen.add(n); }, 10);
  fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(b.programs().map((p) => (p.name === 'sid-be-editor' ? { ...p, status: 'stopped', pid: 0 } : p))));
  const { data: { job } } = await call('/jobs', { body: { kind: 'restart', ids: ['all'], mode: 'force' }, key });
  const last = (await events(job.id)).lines.at(-1);
  clearInterval(look);
  assert.equal(last.say, 'Everything runs again. Still stopped, as before: sid-be-editor.');
  assert.deepEqual([...seen].sort(), ['affected-sid-be-consumer.json', 'affected-sid-be.json']);
  fs.writeFileSync(b.at('/pm2.json'), was);
});

test('a job that only listens to what was interrupted is still at work, and what comes behind its end does not count', async () => {
  const id = `${new Date().toISOString().replace(/[-:.]/g, '')}-restart-0a0b0c0d`, at = new Date().toISOString();
  const write = (...all) => fs.appendFileSync(b.file(id), all.map((l) => `${JSON.stringify({ at, ...l })}\n`).join(''));
  write({ step: 'start', say: 'x', kind: 'restart', ids: ['all'], mode: 'normal', by: 'script' }, { step: 'after', say: 'What was interrupted goes on by itself.' });
  const now = async () => (await call('/jobs')).data.jobs.find((j) => j.id === id);
  assert.deepEqual([(await now()).end, (await call()).data.busy], [null, null]);
  write({ end: 'done', freedBytes: null, code: null, say: 'Everything runs again.' }, { step: 'item', id: 'late', state: 'done' });
  assert.deepEqual([(await now()).end, (await events(id)).lines.length], ['done', 3]);
});

test('the room for programs: not in every version, and then with its state and its tools', async () => {
  const none = (await call('/judge')).data;
  assert.deepEqual([none.supported, none.why, none.state, none.tools], [false, 'This version of the site has no room for programs yet.', null, []]);
  const refused = await call('/jobs', { body: { kind: 'judge', ids: ['plan'] }, key });
  assert.deepEqual([refused.status < 500, refused.message], [true, none.why]);
  b.put(`${b.app}/scripts/judge-setup.sh`, "TOOLS='\ngcc15|small all|C and C++: GCC 15.2|640|ubuntu|see below|66\nx y|all|no|1|a|b|2\n'\n[[ $1 != state ]] || echo '{\"ready\":false,\"why\":null}'\n");
  const { data } = await call('/judge');
  assert.deepEqual([data.supported, data.root, data.state, data.busy], [true, true, { ready: false, why: null }, null]);
  assert.deepEqual(data.tools, [{ id: 'gcc15', label: 'C and C++: GCC 15.2', sets: ['small', 'all'], bytes: 640 * 1_048_576, loadBytes: 66 * 1_048_576 }]);
  assert.ok(data.disk.freeBytes > 0);
  b.put(`${b.app}/scripts/judge-setup.sh`, "echo '{\"ready\":true,\"daily\":true}'\n");
  assert.deepEqual((await call('/judge')).data.state, { ready: true, daily: true });      // at once, not after a while
  assert.equal((await call('/jobs', { body: { kind: 'judge', ids: ['plan'] } })).status, 403);
  assert.equal((await call('/jobs', { body: { kind: 'judge', ids: ['clock'] }, key })).status, 400);
});

test('the stream of a job that says nothing more ends with its folder, and all of them with the process', async () => {
  const id = `${new Date().toISOString().replace(/[-:.]/g, '')}-restart-0a0b0c0e`, care = b.at(`${b.app}/data/care`), at = new Date().toISOString();
  fs.writeFileSync(b.file(id), [{ at, step: 'start', say: 'x', kind: 'restart', ids: ['all'], by: 'script' }, { at, step: 'after', say: 'y' }].map((l) => `${JSON.stringify(l)}\n`).join(''));
  const open = async () => {
    const res = await fetch(`${base}/jobs/${id}/events`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30_000) }), from = res.body.getReader();
    assert.ok((await from.read()).value.length);
    return async () => { while (!(await from.read()).done); return true; };      // eslint-disable-line no-await-in-loop
  };
  const ends = await open();
  for (let i = 0; ; i++) { try { fs.renameSync(care, `${care}-away`); break; } catch (err) { if (i === 100) throw err; await new Promise((r) => { setTimeout(r, 100); }); } }      // eslint-disable-line no-await-in-loop
  assert.ok(await ends());
  fs.rmSync(care, { recursive: true, force: true });
  fs.renameSync(`${care}-away`, care);

  const last = await open();
  closeStreams();
  assert.ok(await last());
  assert.ok(await (await open())(), 'one that comes only then');
});
