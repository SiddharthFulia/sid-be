// Restarting one process and all of them, while somebody follows the lines. The job has to live longer than
// the API that started it, nothing of its surroundings may stay behind in PM2, and PM2 must know afterwards
// what it knew before. Then the job itself is ended in the middle, and PM2 is not there at all.

import fs from 'node:fs';
import { APP, H, OURS, check, environments, follow, healthy, job, look, noSecrets, pids, press, processes, quiet, ready, root, run, saved, savedIsWhole, say, sleep, user, watchHealth } from './stand.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const names = (env) => Object.fromEntries(Object.entries(env).map(([n, e]) => [n, e.names]));
let first;
/** Only these got a new process, and all run. */
function onlyNew(what, before, wanted) {
  const now = processes(), is = Object.fromEntries(now.map((p) => [p.name, p.pid]));
  check(now.length === 6 && now.every((p) => p.status === 'online' && p.pid), `${what}: all six processes run`, now);
  for (const n of Object.keys(before)) check((is[n] !== before[n]) === wanted.includes(n), `${what}: ${n} ${wanted.includes(n) ? 'is a new process' : 'was left alone'}`, [before[n], is[n]]);
}
function surroundings(what) {
  const env = environments();
  for (const n of Object.keys(first)) {
    const was = first[n].names, is = env[n]?.names ?? [];
    check(same(was, is), `${what}: ${n} has the same variables as before`, { more: is.filter((v) => !was.includes(v)), fewer: was.filter((v) => !is.includes(v)) });
    check(!env[n]?.secret, `${what}: nothing of .env has got into the surroundings of ${n}`);
  }
  check(same(saved(), [...OURS, 'other-tool'].sort()), `${what}: PM2 has all of them written down`, saved());
}
const LOOK = /care\.sh advice$/;                          // the API itself looks for what nobody uses, and that is no job
const all = () => user("pgrep -af 'care[^ ]*[.]sh' | grep -v pgrep || true").out.trim().split('\n').filter(Boolean), scripts = () => all().filter((l) => !LOOK.test(l));

await run([
  ['Before', async () => { await ready(); first = environments(); say(names(first)); check(Object.values(first).every((e) => !e.secret), 'the surroundings of the processes hold no secret'); }],
  ['The API itself, while the page follows', async () => {
    const before = pids(), watch = watchHealth(), r = await job('restart', ['sid-be']), seen = await watch.stop();
    onlyNew('restart sid-be', before, ['sid-be']);
    check(r.breaks >= 1, 'the line to the page broke with it, and went on afterwards', r.breaks);
    check(seen.longest < 15_000, `the API was away for ${(seen.longest / 1000).toFixed(1)} s`, seen);
    check(/\d/.test(r.words) && r.lines.length > 1, 'it says how long it was away', r.words);
    surroundings('restart sid-be');
    const now = (await look()).data;
    check(now.busy === null, 'no job is left running', now.busy); check(!scripts().length, 'and no script', scripts());
    const looks = all().filter((l) => /^\d+ timeout /.test(l) && LOOK.test(l)); check(looks.length <= 1, 'the look of the API that was there before has ended with it', looks);
  }],
  ['An open line does not hold the API back', async () => {
    await ready();
    const r = await press('restart', ['sid-be']), id = r.data?.job?.id;
    const open = [follow(id), follow(id), follow(id)], all = await Promise.all(open);
    check(all.every((a) => a.end === 'done' && !a.faults.length), 'three pages at once read the same lines', all.map((a) => [a.end, a.lines.length, a.faults.slice(0, 2)]));
    check(same(all[0].lines, all[2].lines), 'word for word');
    const { out, err } = processes().find((p) => p.name === 'sid-be'), log = fs.readFileSync(out, 'utf8') + fs.readFileSync(err, 'utf8');
    check(!/timed out after 8s/.test(log), 'the API ended by itself and was not forced');
  }],
  ...['sid-be-consumer', 'sid-be-editor', 'sid-be-judge', 'face-service'].map((n) => [`Only ${n}`, async () => { const before = pids(); await job('restart', [n]); onlyNew(`restart ${n}`, before, [n]); }]),
  ['All of them', async () => {
    const before = pids(), r = await job('restart', ['all'], { cut: 2 });
    onlyNew('restart all', before, OURS); surroundings('restart all'); say(`took ${r.took} ms`);
  }],
  ['Five presses in the same moment', async () => {
    await ready(); const before = pids(), from = Date.now();
    const all = await Promise.all(Array.from({ length: 5 }, () => press('restart', ['face-service']))), taken = all.filter((r) => r.status === 202);
    check(taken.length === 1 && all.filter((r) => r.status === 409 && r.json?.code === 'BUSY' && r.data?.job?.id === taken[0].data.job.id).length === 4, `one is taken, four are told which job runs (${Date.now() - from} ms)`, all.map((r) => [r.status, r.json?.code, r.data?.job?.id]));
    const r = await follow(taken[0].data.job.id); check(r.end === 'done', 'it ends well', r.last); onlyNew('five presses', before, ['face-service']);
    check(processes().find((p) => p.name === 'face-service').restarts <= 3, 'restarted once by them', processes());
  }],
  ['Names that are not ours', async () => {
    await ready(); const before = pids();
    for (const ids of [['other-tool'], ['nginx'], ['0'], [0], ['sid-be', 'all'], ['sid-be-consumer', 'sid-be-editor'], ['--all'], ['sid-be; id'], [], ['ALL'], ['/']]) { const r = await press('restart', ids); check(r.status === 400, `restart ${JSON.stringify(ids)} is refused`, [r.status, r.text]); if (r.status === 202) await follow(r.data.job.id); }
    onlyNew('after all those', before, []);
  }],
  ['A process that somebody has stopped', async () => {
    user('pm2 stop sid-be-editor >/dev/null'); await sleep(11_000); await ready();      // what PM2 says is kept for ten seconds
    const now = (await look()).data; check(now.processes.find((p) => p.name === 'sid-be-editor')?.status === 'stopped', 'the page shows that it is stopped', now.processes);
    const r = await job('restart', ['sid-be-editor'], { wants: null }); say(r.end, r.words);
    user('pm2 restart sid-be-editor >/dev/null'); await sleep(1500);
    check(processes().every((p) => p.status === 'online'), 'all run again');
  }],
  ['A process that does not come back', async () => {
    root(`mv ${APP}/python/venv/made_up_face.py ${APP}/python/venv/away.py`);
    const r = await job('restart', ['face-service'], { wants: null, ms: 200_000 });
    check(r.end === 'failed', 'it is not called done', [r.last, r.words]);
    root(`mv ${APP}/python/venv/away.py ${APP}/python/venv/made_up_face.py`);
    user('pm2 restart face-service >/dev/null'); await sleep(2000); check(processes().every((p) => p.status === 'online'), 'all run again', processes());
  }],
  ['The job is ended in the middle', async () => {
    await ready();
    const r = await press('restart', ['all']), id = r.data?.job?.id; await sleep(700);
    const mine = scripts(); say(mine);
    check(mine.length > 0, 'there is a script to end'); root(`kill -9 ${mine.map((l) => l.split(' ')[0]).join(' ')}`);
    await healthy(); await sleep(1500); await ready();
    const now = (await look()).data, list = (await import('./stand.mjs').then((s) => s.ask('GET', '/admin/care/jobs'))).data;
    const it = (Array.isArray(list) ? list : list.jobs ?? list.items ?? []).find((j) => j.id === id);
    check(it?.end === 'failed' && it.endedAt && now.busy === null, 'it is shown as ended without a result, not as running', [it, now.busy]);
    const seen = await follow(id, { ms: 10_000 }); check(seen.end === 'failed', 'its lines end too', seen.last);
    user('pm2 restart all >/dev/null'); await healthy(); await sleep(1500);
    await job('restart', ['sid-be-consumer']);
    const half = `${APP}/data/care/${id}.jsonl`;
    if (fs.existsSync(half)) { fs.appendFileSync(half, '{"at":"2027-01-01T00:00:00.000Z","st'); const again = await follow(id, { ms: 10_000 }); check(again.end === 'failed' && !again.faults.length, 'half a line at the end does no harm', again.faults); }
  }],
  ['Over SSH', async () => {
    const help = user('bash ~/sid-be/scripts/care.sh help'); say(help.all); check(help.code === 0 && help.out.split('\n').length > 5, 'help explains it');
    const state = user('cd / && bash ~/sid-be/scripts/care.sh state'); let j = null; try { j = JSON.parse(state.out); } catch { /* red below */ } check(j, 'state is JSON, from any folder', state.all.slice(0, 600));
    for (const line of ['', 'nonsense', 'clean', 'clean /etc', 'clean pip-cache ../x', 'restart', 'restart nginx', 'restart --all', 'trash', 'trash ../sid-be', 'deploy --force']) {
      const before = pids(), r = user(`bash ~/sid-be/scripts/care.sh ${line}`); check(line === '' || r.code !== 0, `care.sh ${line || '(nothing)'}: refused`, r.all.slice(0, 300)); check(same(before, pids()), `care.sh ${line}: nothing was restarted`);
    }
    const asRoot = root(`bash ${APP}/scripts/care.sh restart all`); check(asRoot.code !== 0 && root('pgrep -u root -f "[P]M2 v.*God Daemon"').code !== 0, 'as root: refused, and no PM2 of root was started', asRoot.all.slice(0, 400));
    const owned = root(`find ${APP} ${H}/.pm2 ! -user ubuntu | head`).out; check(!owned.trim(), 'nothing in the app belongs to root', owned);
    const before = pids(); root(`script -qec "sudo -H -u ubuntu bash -lc 'bash ~/sid-be/scripts/care.sh restart sid-be'" /dev/null < /dev/null > /tmp/by-hand 2>&1 & line=$!; sleep 1; kill -HUP $line`);
    check(await quiet(), 'the job by hand goes on to its end without its line'); await healthy(); await ready(); onlyNew('by hand, and the line drops after a second', before, ['sid-be']);
  }],
  ['PM2 is not there', async () => {
    user('pm2 kill >/dev/null'); await sleep(1000);
    const r = user('timeout 200 bash ~/sid-be/scripts/care.sh restart all', { ms: 220_000 }); say(r.all.slice(-900));
    check(r.code !== 0 && /PM2 is not running/.test(r.all), 'it says so, and does not start a PM2 of its own', [r.code, r.all.slice(-300)]); check(root('pgrep -f "[P]M2 v.*God Daemon"').code !== 0, 'none was started');
    check(same(saved(), [...OURS, 'other-tool'].sort()), 'what PM2 has written down still has all of them', saved());
    root('systemctl restart pm2-ubuntu'); check(await healthy(), 'it starts from that');
  }],
  ['After a start of the machine', async () => {
    root('systemctl restart pm2-ubuntu'); check(await healthy(), 'the API is there again'); await sleep(3000);
    const now = processes(); check(now.length === 6 && now.every((p) => p.status === 'online'), 'all six processes came back by themselves', now);
    surroundings('after a start'); savedIsWhole('after the restarts'); noSecrets('after the restarts');
  }],
]);
