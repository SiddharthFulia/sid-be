// The vault login and the links that open one file.
//
//   npx -y node@22 --test tests/auth/

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let server; let base; let vault; let jwt; let cwd; const back = process.cwd();
const PASSWORD = 'a test password'; const SESSION_SECRET = 'a test session secret';
before(async () => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-test-')); process.chdir(cwd);
  Object.assign(process.env, { DOTENV_CONFIG_PATH: path.join(cwd, 'none.env'), VAULT_PASSWORD: PASSWORD, VAULT_JWT_SECRET: SESSION_SECRET });
  delete process.env.FILE_LINK_SECRET;
  vault = await import('../../services/auth/vault.js'); jwt = (await import('jsonwebtoken')).default;
  const app = (await import('express')).default(); app.use((await import('express')).default.json()); app.use((await import('../../routes/auth/index.js')).default);
  server = app.listen(0, '127.0.0.1'); await new Promise((done) => server.once('listening', done)); base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); process.chdir(back); fs.rmSync(cwd, { recursive: true, force: true }); });

// Nginx sets X-Real-IP; anything the caller sends as X-Forwarded-For counts for nothing.
const login = async (password, ip, more = {}) => {
  const res = await fetch(`${base}/auth/vault-login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Real-IP': ip, ...more }, body: JSON.stringify({ password }) });
  return { http: res.status, retry: Number(res.headers.get('retry-after')), ...(await res.json()) };
};

test('ten wrong tries, then that address waits, and only that one', async () => {
  for (let i = 0; i < 10; i += 1) assert.equal((await login(`wrong ${i}`, '203.0.113.1', { 'X-Forwarded-For': `198.51.100.${i}` })).http, 401);
  const no = await login(PASSWORD, '203.0.113.1', { 'X-Forwarded-For': '198.51.100.99' });
  assert.equal(no.http, 429); assert.match(no.message, /Please wait 15 minutes/); assert.ok(no.retry > 880 && no.retry <= 900);
  const yes = await login(PASSWORD, '203.0.113.2'); assert.equal(yes.http, 200); assert.ok(vault.verifyVaultToken(yes.data.token));
});

test('many guesses at the same moment do not slip through', async () => {
  const all = await Promise.all(Array.from({ length: 30 }, (_, i) => login(`wrong ${i}`, '203.0.113.3')));
  assert.deepEqual([401, 429].map((code) => all.filter((r) => r.http === code).length), [10, 20]);
});

test('one IPv6 network counts as one address', async () => {
  for (let i = 0; i < 10; i += 1) await login('wrong', `2001:db8:1:20${i}::1`);
  assert.equal((await login(PASSWORD, '2001:db8:1:2ff::9')).http, 429);
});

test('a right password clears the tries before it, and odd input is only wrong', async () => {
  for (let round = 0; round < 3; round += 1) {
    for (const odd of ['wrong', '', null, 7, { a: 1 }, [PASSWORD], `${PASSWORD} `]) assert.equal((await login(odd, '203.0.113.4')).http, 401);
    assert.equal((await login(PASSWORD, '203.0.113.4')).http, 200);
  }
});

test('guesses from everywhere slow logins down but never lock the owner out', async () => {
  const { createLoginLimit } = await import('../../services/auth/loginLimit.js');
  let time = 1e12; const limit = createLoginLimit({ now: () => time });
  for (let i = 0; i < 40; i += 1) limit.take(`a${i}`); assert.equal(limit.waitMs(), 0);
  for (let i = 0; i < 20; i += 1) limit.take(`b${i}`); assert.equal(limit.waitMs(), 1000);
  for (let i = 0; i < 5000; i += 1) limit.take(`c${i}`); assert.equal(limit.waitMs(), 5000); assert.equal(limit.take('owner').ok, true);
  time += 15 * 60_000 + 1; assert.equal(limit.wrongLately(), 0); assert.equal(limit.waitMs(), 0);

  for (let i = 0; i < 10; i += 1) { limit.take('x'); time += 60_000; }
  assert.deepEqual(limit.take('x'), { ok: false, retrySec: 300 }); time += 300_001; assert.equal(limit.take('x').ok, true);
});

test('sessions from before still count, links have a secret of their own', async () => {
  const old = jwt.sign({ scope: 'vault' }, SESSION_SECRET, { expiresIn: '30d' });
  assert.equal((await fetch(`${base}/auth/vault-status`, { headers: { Authorization: `Bearer ${old}` } })).status, 200);

  const link = vault.signFileLink('edit:1'); const steady = vault.signSteadyLink('editor:1');
  for (const [t, file] of [[link, 'edit:1'], [steady, 'editor:1']]) {
    assert.throws(() => jwt.verify(t, SESSION_SECRET)); assert.equal(vault.verifyVaultToken(t), null);
    assert.equal(vault.mayReadFile({ query: { t } }, file), true); assert.equal(vault.mayReadFile({ query: { t } }, 'edit:2'), false);
  }
  assert.equal(vault.mayReadFile({ query: { t: jwt.sign({ scope: 'file', file: 'edit:1' }, SESSION_SECRET) } }, 'edit:1'), false);
  const kept = fs.readFileSync(path.join(cwd, 'data', 'link-secret'), 'utf8'); assert.match(kept, /^[0-9a-f]{96}$/); assert.ok(jwt.verify(link, kept));
  assert.deepEqual(fs.readdirSync(path.join(cwd, 'data')), ['link-secret']);
});

test('several processes that start together agree on one secret', async () => {
  const { spawn } = await import('node:child_process'); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-many-'));
  const code = `import(${JSON.stringify(new URL('../../services/auth/linkSecret.js', import.meta.url).href)}).then((m) => process.stdout.write('SECRET:' + m.linkSecret()))`;
  const run = () => new Promise((done) => { let out = ''; const p = spawn(process.execPath, ['-e', code], { cwd: dir }); p.stdout.on('data', (d) => { out += d; }); p.on('close', () => done(crypto.createHash('sha256').update(out.split('SECRET:')[1] || `nothing ${Math.random()}`).digest('hex'))); });
  const got = await Promise.all(Array.from({ length: 6 }, run)); assert.equal(new Set(got).size, 1); fs.rmSync(dir, { recursive: true, force: true });
});

test('production warns about a password that stands in the public code, and never prints it', async () => {
  const { spawnSync } = await import('node:child_process');
  const file = new URL('../../services/auth/vault.js', import.meta.url);
  const known = fs.readFileSync(file, 'utf8').match(/PUBLIC_PASSWORD = '([^']*)'/)[1];
  const start = (env) => {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(file.href)}); process.exit(0)`], { encoding: 'utf8', env: { ...process.env, NODE_ENV: 'production', VAULT_JWT_SECRET: 'x'.repeat(40), ...env } });
    return r.stdout + r.stderr;
  };
  for (const password of [known, known.toUpperCase(), `${known} `, '']) {
    const out = start({ VAULT_PASSWORD: password });
    assert.match(out, /vault password or VAULT_JWT_SECRET/);
    assert.doesNotMatch(out, new RegExp(`\\b${known}\\b`, 'i'));
  }
  assert.doesNotMatch(start({ VAULT_PASSWORD: 'a long one of my own' }), /vault password or/);
  assert.match(start({ VAULT_PASSWORD: 'a long one of my own', VAULT_JWT_SECRET: '' }), /vault password or/);
});
