// What takes long on the server still gets through the web server in front of the API, which gives up
// when no byte comes for a minute. Here everything is ten times as fast: 7 s of work, 6 s of patience.
process.env.VAULT_PASSWORD = 'the password';
process.env.VAULT_JWT_SECRET = 'for the tests';
process.env.ROOMS = 'off';
process.env.PATIENT_ANSWER_MS = '1500';
await import('../ownFolder.mjs');
const { default: test, after } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { default: http } = await import('node:http');
const { BASH, box } = await import('./box.mjs');

// The script of this server waits as long as the file `slow` says, then it says the file `answer` or fails.
const b = box();
fs.writeFileSync(b.at(`${b.app}/scripts/care.sh`), `#!/usr/bin/env bash
if [[ $1 == home ]]; then sleep "$(<"${b.R}/slow")"; [[ -e "${b.R}/answer" ]] || exit 1; cat "${b.R}/answer"; exit; fi
echo '{"busy":null}'
`);
fs.rmSync(b.at(`${b.app}/data/sid.db`));
const own = process.cwd();
process.chdir(b.at(b.app));
Object.assign(process.env, b.env, { CARE_BASH: BASH });
const { default: app } = await import('../../app.js');
const { patientAnswer } = await import('../../helpers/patientAnswer.js');
const { signVaultToken } = await import('../../services/auth/vault.js');

const listen = (server) => new Promise((done) => { server.listen(0, '127.0.0.1', () => done(server.address().port)); });
const api = http.createServer(app), inner = await listen(api);
let gaveUp = 0;
const front = http.createServer((req, res) => {
  const up = http.request({ host: '127.0.0.1', port: inner, method: req.method, path: req.url, headers: req.headers }, (from) => { res.writeHead(from.statusCode, from.headers); from.pipe(res); });
  up.setTimeout(6000, () => { gaveUp += 1; up.destroy(); if (!res.headersSent) res.writeHead(504).end('<html>504</html>'); else res.destroy(); });
  up.on('error', () => {});
  req.pipe(up);
});
const outer = await listen(front);
after(() => { for (const s of [api, front]) { s.close(); s.closeAllConnections(); } process.chdir(own); });

const headers = { authorization: `Bearer ${signVaultToken()}`, 'accept-encoding': 'gzip, br', 'content-type': 'application/json' };
const ask = (path, more = {}) => fetch(`http://127.0.0.1:${outer}/api/admin/care${path}`, { headers, ...more });
headers['x-care-key'] = (await (await ask('/open', { method: 'POST', body: '{"password":"the password"}' })).json()).data.key;
const soon = (s, answer) => { b.put('/slow', String(s)); if (answer) b.put('/answer', JSON.stringify(answer)); else fs.rmSync(b.at('/answer'), { force: true }); };

test('an answer that takes longer than the web server waits still arrives, and one that fails says so', async () => {
  soon(7);
  const bad = await ask('/home'), text = await bad.text();
  assert.match(text, /^ {3,}\{/);
  const said = JSON.parse(text);
  assert.deepEqual([bad.status, bad.headers.get('content-encoding'), said.status, said.code, said.data, gaveUp], [200, null, false, 'FAILED', null, 0]);

  soon(7, { items: [], trash: [] });
  const good = await ask('/home'), all = await good.text();
  assert.match(all, /^ {3,}\{/);
  assert.match(good.headers.get('content-type'), /^application\/json/);
  assert.equal(good.headers.get('cache-control'), 'no-store, no-transform');
  const { data: { lookedAt, ...data }, ...rest } = JSON.parse(all);
  assert.deepEqual([good.status, rest, data, gaveUp], [200, { status: true, message: 'OK' }, { items: [], trash: [] }, 0]);
  assert.ok(Math.abs(Date.parse(lookedAt) - Date.now()) < 60_000, lookedAt);      // when the list was asked for
});

test('what is ready soon keeps its status and has nothing in front', async () => {
  for (const [path, more, status] of [['/jobs', {}, 200], ['/jobs', { method: 'POST', body: '{"kind":"rm"}' }, 400]]) {
    const res = await ask(path, more);      // eslint-disable-line no-await-in-loop
    assert.deepEqual([res.status, res.headers.get('cache-control'), res.headers.has('content-length'), (await res.text())[0]], [status, 'no-store', true, '{']);      // eslint-disable-line no-await-in-loop
  }
});

test('when the visitor leaves, nothing is sent any more', async () => {
  let sent = 0, gone = null;
  const server = http.createServer((_req, res) => {
    Object.assign(res, { status: (n) => { res.statusCode = n; return res; }, set: (all) => { for (const [k, v] of Object.entries(all)) res.setHeader(k, v); return res; } });
    const write = res.write.bind(res);
    res.write = (words) => { sent += 1; return write(words); };
    patientAnswer(res, 50);
    gone = new Promise((done) => { res.once('close', done); });
  });
  const port = await listen(server);
  await assert.rejects(fetch(`http://127.0.0.1:${port}`, { signal: AbortSignal.timeout(400) }).then((res) => res.text()));
  await gone;
  const until = sent;
  await new Promise((r) => { setTimeout(r, 300); });
  server.close();
  assert.ok(until >= 2);
  assert.equal(sent, until);
});
