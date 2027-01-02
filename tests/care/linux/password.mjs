// A user who would have to type a password for sudo. What needs root is not possible from the page then: it has
// to say so, with the line to type, try nothing, and wait for no password. Everything else works as ever.
// And the door: who may do all this at all.

import { APP, H, ask, check, environments, healthy, job, logIn, look, noSecrets, onlyThis, openCare, picture, ready, root, run, savedIsWhole, say, sleep, there, user } from './stand.mjs';
import { release } from './versions.mjs';

const ROOTS = ['apt-cache', 'journal', 'old-logs', 'ollama', 'old-snaps'], OWN = ['pip-cache', 'npm-cache', 'site-logs', 'join-uploads'];

await run([
  ['What the page shows', async () => {
    const now = await ready(); say(now.items);
    check(now.root === false && now.rights === 'own', 'it may not become root');
    for (const id of ROOTS) { const i = now.items.find((x) => x.id === id); check(i && i.can === false && i.why?.length > 10 && /sudo/.test(i.command ?? ''), `${id}: not possible, with a reason and the line to type`, i); }
    for (const id of OWN) check(now.items.find((x) => x.id === id)?.can === true, `${id}: possible`, now.items.find((x) => x.id === id));
  }],
  ['What it recommends', async () => {
    let now; for (const until = Date.now() + 240_000; Date.now() < until; await sleep(2000)) { now = (await look()).data; if (now.advice.lookedAt && !now.advice.looking) break; }
    say(now.advice, now.items.map((i) => [i.id, i.can, i.advice?.verdict]));
    const { ids, locked } = now.advice, by = (id) => now.items.find((i) => i.id === id);
    check(ids.length && ids.every((id) => by(id).can), 'only what it can do itself', ids);
    check(locked.ids.length && locked.bytes > 0 && locked.ids.every((id) => ROOTS.includes(id) || id === 'old-packages' || id === 'crash-dumps'), 'and apart from it what needs those rights', locked);
  }],
  ['What needs root is not tried', async () => {
    const before = picture();
    for (const id of ROOTS) { const from = Date.now(), r = await job('clean', [id], { wants: null, ms: 60_000 }); check(r.end !== 'done' && Date.now() - from < 20_000, `${id}: refused, without waiting for a password`, [r.status, r.end, r.words]); }
    onlyThis('after those five', before, picture());
    for (const f of ['/usr/local/bin/ollama', '/var/log/made-up/a.log.1', '/var/cache/apt/archives/made-up_1.0_arm64.deb']) check(there(f), `${f} is still there`);
  }],
  ['One of each kind', async () => {
    // Only an order made by hand names something that can't go, the page has no button there. All of it is looked at before
    // the first thing goes, so nothing does.
    const one = `${H}/.cache/pip/http/a/b/one`, journal = () => Number(root('du -sb /var/log/journal | cut -f1').out), size = journal(), before = picture();
    const r = await job('clean', ['journal', 'pip-cache'], { wants: 'failed' }), of = (id) => r.lines.find((l) => l.step === id);
    check(r.code === 'NOT_DONE' && r.last?.say === 'Nothing was deleted.' && r.freed === 0, 'nothing was deleted, and it says so', r.last);
    check(of('journal')?.ok === false && /administrator rights/.test(of('journal').say), 'the line of the journal names the rights', r.lines);
    onlyThis('after an order with one thing that it may not delete', before, picture());
    check(there(one) && size > 0 && journal() >= size, 'the cache of pip and the journal are still there', [size, journal()]);
    await job('clean', ['pip-cache']);
    check(!there(one), 'the cache of pip alone goes without those rights');
  }],
  ['What works as ever', async () => {
    await job('clean', ['npm-cache', 'site-logs', 'join-uploads']); await job('restart', ['all']);
    const env = environments(); check(Object.values(env).every((e) => !e.secret), 'no secret in the surroundings');
    release('B');
    await job('deploy'); check((await healthy())?.json.message === 'B', 'a new version runs');
    const logins = () => root('grep "sudo.*ubuntu.*COMMAND=" /var/log/auth.log').out.split('\n').filter(Boolean);
    let lines = logins().length; for (let i = 0, quiet = 0; i < 30 && quiet < 3; i += 1) { await sleep(1000); const now = logins().length; quiet = now === lines ? quiet + 1 : 0; lines = now; }      // what came before is written by then
    for (let i = 0; i < 20; i += 1) await look();
    await sleep(1000);
    const more = logins().slice(lines); say(more); check(more.length <= 3, 'twenty looks of the page do not fill the log of the logins', more);      // the third is the long look for what nobody uses
  }],
  ['The door', async () => {
    const gate = [['GET', '/admin/care'], ['POST', '/admin/care/open'], ['GET', '/admin/care/home'], ['POST', '/admin/care/jobs'], ['GET', '/admin/care/jobs'], ['GET', '/admin/care/jobs/x/events']];
    for (const [m, p] of gate) for (const token of [null, 'x.y.z']) { const r = await ask(m, p, { token, body: m === 'POST' ? { kind: 'clean', ids: ['pip-cache'], password: 'x' } : undefined }); check(r.status === 401, `${m} ${p} without the login: 401`, [r.status, r.text]); }
    await ready();
    for (const careKey of [null, 'x', '0'.repeat(64)]) { const r = await ask('POST', '/admin/care/jobs', { body: { kind: 'clean', ids: ['site-logs'] }, careKey }); check(r.status === 403 && r.json?.code === 'CARE_KEY', `a job with the key ${JSON.stringify(careKey).slice(0, 6)}: 403 CARE_KEY`, [r.status, r.text]); }
    const mine = await openCare(); check(mine.status === 200 && mine.data.key.length >= 32 && mine.headers.get('cache-control')?.includes('no-store'), 'the key is long, and nobody keeps the answer', [mine.status, mine.headers.get('cache-control')]);
    const big = await ask('POST', '/admin/care/jobs', { raw: JSON.stringify({ kind: 'clean', ids: ['x'.repeat(17_000)] }) }); check(big.status === 413, 'a body of 17 KB: 413', [big.status, big.text]);
    for (const raw of ['', '{', '[]', 'null', '"x"', '{"kind":{"a":1},"ids":{"length":1,"0":"journal"}}']) { const r = await ask('POST', '/admin/care/jobs', { raw }); check(r.status === 400, `the body ${raw || '(none)'}: 400`, [r.status, r.text]); }
    for (const id of ['..%2F..%2F..%2F.env', '%2e%2e%2f.env', 'lock', '.lock', '*', 'x'.repeat(3000)]) { const r = await ask('GET', `/admin/care/jobs/${id}/events`); check([400, 404, 414, 431].includes(r.status) && !/VAULT|PORT/.test(r.text), `the job ${id.slice(0, 24)}: not there`, [r.status, r.text.slice(0, 200)]); }
    check(!/admin\/care/.test((await ask('GET', '/api-catalog', { token: null, careKey: null })).text), 'not in the public list of the API');
  }],
  ['Wrong passwords', async () => {
    const codes = []; for (let i = 0; i < 7; i += 1) { const r = await openCare(`wrong ${i}`, { headers: { 'X-Forwarded-For': `10.0.0.${i}, 203.0.113.5`, 'X-Real-IP': '203.0.113.5' } }); codes.push([r.status, r.json?.code]); }
    check(codes.slice(0, 5).every(([s, c]) => s === 403 && c === 'WRONG_PASSWORD') && codes.slice(5).every(([s, c]) => s === 429 && c === 'TOO_MANY'), 'five tries, then a wait, whatever address is written into the request', codes);
    const right = await openCare(undefined, { headers: { 'X-Forwarded-For': '203.0.113.5', 'X-Real-IP': '203.0.113.5' } }); check(right.status === 429 && right.json.data?.retryAfterMs > 0 || right.json?.retryAfterMs > 0, 'the right one has to wait as well, and is told how long', [right.status, right.text]);
    for (const password of [null, 5, {}, ['a'], '', 'x'.repeat(5000)]) { const r = await openCare(password); check([400, 403, 429].includes(r.status), `the password ${JSON.stringify(password).slice(0, 12)}: refused`, [r.status, r.text]); }
  }],
  ['At the end', async () => { await logIn(); savedIsWhole('without root'); noSecrets('without root'); const owned = root(`find ${APP} ! -user ubuntu | head`).out; check(!owned.trim(), 'nothing in the app belongs to root', owned); }],
]);
