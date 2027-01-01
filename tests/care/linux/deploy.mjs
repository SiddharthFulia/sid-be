// Deploying from the page: a good version, nothing new, the deploy of GitHub in the same moment, and versions
// that are broken in every way we could think of. Whatever comes, the version before has to be back by itself,
// with its packages, its processes and not one file more or less.
//
//   node deploy.mjs <good|github|start|late|answer|install|files|middle|both>

import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { APP, H, OURS, ask, check, environments, follow, healthy, job, look, noSecrets, onlyThis, picture, pids, press, processes, ready, root, run, saved, savedIsWhole, say, sha, sleep, there, user, watchHealth } from './stand.mjs';
import { GOOD, WORK, deployOfGithub, edit, first, firstOfAll, github, release } from './versions.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const answers = async () => (await ask('GET', '/health', { token: null, careKey: null })).json?.message;
// npm writes its list of packages anew. A way back puts the one of git there, so this one file may differ.
const state = () => user('git -C ~/sid-be status --porcelain').out.split('\n').filter((l) => l && !l.endsWith(' package-lock.json')).join('\n');
const MAY = [new RegExp(`^${APP}/package-lock\\.json(:|$)`), new RegExp(`^${APP}/\\.git(/|$)`), new RegExp(`^${H}/\\.npm(/|$)`), new RegExp(`^${H}/\\.(config|cache)(/|$)`),
  new RegExp(`^${APP}/data/ml/private\\.db(-wal|-shm)?$`)];     // the API writes into this one at each start; savedIsWhole() looks into it
const site = ['sid-be', 'sid-be-consumer', 'sid-be-editor'];
let env;
const surroundings = (what) => { const now = environments(); check(Object.keys(env).every((n) => same(env[n].names, now[n]?.names) && !now[n]?.secret), `${what}: the processes have the same variables as before, and no secret`, Object.entries(now).map(([n, e]) => [n, e.secret, e.names.filter((v) => !env[n]?.names.includes(v))])); };

/** Nothing of a broken version is left. `quiet`: it was found out before anything was restarted. */
async function wentBack(what, was, r, { quiet = false } = {}) {
  check(r.end === 'failed', `${what}: it says that it failed`, r.last);
  check(await healthy(20_000) && await answers() === was.answers, `${what}: the version before answers`, await answers());
  check(sha() === was.sha && state() === was.state, `${what}: its code is back`, user('git -C ~/sid-be status --short | head; git -C ~/sid-be log --oneline -2').out);
  const now = processes();
  check(same(now.map((p) => p.name).sort(), Object.keys(was.pids).sort()) && now.every((p) => p.status === 'online'), `${what}: the same five processes run, and no other`, now);
  if (quiet) check(same(was.pids, pids()), `${what}: nothing was restarted at all`, [was.pids, pids()]);
  check(now.find((p) => p.name === 'face-service')?.pid === was.pids['face-service'], `${what}: the other services were left alone`);
  check(same(saved(), was.saved), `${what}: PM2 has written down what it had`, saved());
  onlyThis(what, was.picture, picture(), { may: MAY, git: true });
  const again = user('pm2 restart sid-be >/dev/null'); check(!again.code && await healthy(30_000), `${what}: it also starts once more`);
  savedIsWhole(what);
}
const before = async () => { await ready(); return { sha: sha(), state: state(), pids: pids(), saved: saved(), answers: await answers(), picture: picture() }; };
/** What npm does at the end of an installation takes longer. */
const slower = (words) => edit('package.json', (s) => s.replace('"postinstall": "', `"postinstall": "${words} `));
/** Waits until npm is at that point. */
const installing = async () => { for (let i = 0; i < 400; i += 1) { if (!user("pgrep -f '[s]leep 21'").code) return; await sleep(300); } throw new Error('npm did not get that far'); };
/** A broken version comes, and the one before has to be back. */
async function broken(name, change, { quiet, ms, code, during, away } = {}) {
  const was = await before(), to = release(name, change);
  const watch = watchHealth(), [r] = await Promise.all([job('deploy', [], { wants: 'failed', ms }), during?.()]), seen = await watch.stop();
  say(`the API was away for ${seen.away.join(', ') || 'no'} ms, it said ${JSON.stringify(seen.said)}`);
  if (away) check(seen.longest < away * 1000, `${name}: the site was away for less than ${away} s`, seen.away);
  if (code) check(r.code === code, `${name}: the code is ${code}`, r.last);
  check(to !== was.sha, 'there was another version');
  await wentBack(name, was, r, { quiet });
  return { was, r, seen };
}
async function good(name, change, what = `the good version ${name}`) {
  const was = { pids: pids(), sha: sha() }, to = release(name, change), watch = watchHealth(), r = await job('deploy'), seen = await watch.stop();
  check(r.end === 'done' && sha() === to && await answers() === name, `${what}: runs`, [r.last, await answers()]);
  const now = pids(); check(site.every((n) => now[n] && now[n] !== was.pids[n]) && now['face-service'] === was.pids['face-service'] && now['other-tool'] === was.pids['other-tool'], `${what}: the three processes of the site are new, the others were left alone`, [was.pids, now]);
  check(processes().every((p) => p.status === 'online') && same(saved(), [...OURS, 'other-tool'].sort()), `${what}: all run, and PM2 has them written down`, [processes(), saved()]);
  say(`the API was away for ${(seen.longest / 1000).toFixed(1)} s, the whole took ${(r.took / 1000).toFixed(0)} s`); surroundings(what);
  return { r, seen };
}
const parts = {
  good: [
    ['Nothing new', async () => {
      await ready(); env = environments(); const was = pids(), now = (await look()).data;
      say(now.version); check(now.version.id && GOOD.length === 40, 'the page shows which version runs');
      const r = await job('deploy'); check(r.code === 'NOTHING_NEW' && same(was, pids()), 'it says that there is nothing new, and restarts nothing', r.last);
    }],
    ['The same once more, because somebody wants it', async () => {
      const was = pids(), to = sha(), r = await job('deploy', [], { again: true }), now = pids();
      check(site.every((n) => now[n] !== was[n]) && now['face-service'] === was['face-service'] && sha() === to, 'installed and restarted again', [r.last, was, now]); surroundings('again');
    }],
    ['A new version', async () => {
      fs.writeFileSync(`${APP}/by-hand.txt`, 'kept'); root(`chown ubuntu:ubuntu ${APP}/by-hand.txt`);
      const was = await before(); await good('B');
      const now = picture(); onlyThis('a new version', was.picture, now, { may: [...MAY, new RegExp(`^${APP}/(node_modules(/|$)|controllers/health/index\\.js$)`)] });
      check(there(`${APP}/by-hand.txt`), 'a file somebody has put into the folder stays'); savedIsWhole('a new version');
      check(fs.readdirSync(`${APP}/data/copies`).some((n) => n.endsWith('.db')), 'a copy of the database was made before', fs.readdirSync(`${APP}/data/copies`));
      const v = (await look()).data.version; check(sha().startsWith(v.id) || v.id === sha(), 'the page shows the new version', v);
    }],
    ['A version with one more package, pressed twice', async () => {
      const name = 'left-pad';
      const a = good('C', () => { edit('package.json', (s) => s.replace('"ws":', `"${name}": "1.3.0",\n    "ws":`)); user(`cd ${WORK} && npm install --package-lock-only --no-audit --no-fund --ignore-scripts`); });
      await sleep(2500); await ready(); const second = await press('deploy'); check(second.status === 409 && second.data?.job?.kind === 'deploy', 'the second press is told that one runs', [second.status, second.text]);
      await a; check(there(`${APP}/node_modules/${name}/package.json`), 'the package is there');
    }],
    ['Without a way to the newest version', async () => {
      const was = await before(); root('mv /srv/origin.git /srv/away.git');
      const r = await job('deploy', [], { wants: 'failed', ms: 200_000 }); check(r.code === 'NOT_FETCHED', 'the code is NOT_FETCHED', r.last);
      root('mv /srv/away.git /srv/origin.git'); check(same(was.pids, pids()), 'nothing was restarted'); onlyThis('not fetched', was.picture, picture(), { may: MAY });
    }],
    ['A program of git was ended in the middle once', async () => {
      const was = await before(), to = release('D'); fs.writeFileSync(`${APP}/.git/index.lock`, ''); root(`chown ubuntu:ubuntu ${APP}/.git/index.lock`);
      const r = await job('deploy', [], { wants: null, ms: 200_000 }); say(r.end, r.code);
      check((r.end === 'done' && await answers() === 'D' && sha() === to) || (r.end === 'failed' && same(was.pids, pids()) && sha() === was.sha && await answers() === was.answers), 'either all of the new version or all of the one before', [r.last, sha(), await answers()]);
      root(`rm -f ${APP}/.git/index.lock`); await good('E');
    }],
  ],
  github: [
    ['GitHub alone, with the new steps', async () => { await ready(); release('B'); const r = await deployOfGithub().ends; check(r.code === 0 && await healthy() && await answers() === 'B', 'deployed', r.out.slice(-900)); check(!/old backup|project-2024|\/home\/ubuntu\/(?!sid-be|\.nvm|\.pm2)/.test(r.out), 'its log, which everybody can read, shows no name of the home folder'); }],
    ['GitHub comes while ours is at work', async () => {
      await sleep(1500); await ready(); const to = release('C');
      const r = await press('deploy'); check(r.status === 202, 'ours starts', r.text); await sleep(1500);
      const other = deployOfGithub(), mine = await follow(r.data.job.id), theirs = await other.ends;
      check(mine.end === 'done' && theirs.code === 0, 'both end well, one after the other', [mine.last, theirs.code, theirs.out.slice(-900)]);
      check(await healthy() && await answers() === 'C' && sha() === to, 'the new version runs', [await answers(), sha()]);
      check(processes().length === 5 && processes().every((p) => p.status === 'online'), 'all five processes run', processes());
      check(!user('cd ~/sid-be && npm ls --omit=dev --depth=0 2>&1 | grep -iE "missing|invalid|extraneous"').out.trim() && !state().split('\n').some((l) => l && !l.startsWith('??')), 'packages and code are whole', state());
    }],
    ['We come while GitHub is at work', async () => {
      await sleep(1500); await ready(); const to = release('D'), other = deployOfGithub(); await sleep(900);
      let r = await press('clean', ['npm-cache']); for (let i = 0; i < 60 && ![202, 409].includes(r.status); i += 1) { await sleep(500); await ready().catch(() => {}); r = await press('clean', ['npm-cache']); }      // it may restart just now
      const now = (await look()).data; say('pressed:', r.status, r.text, 'busy:', now?.busy);
      check([202, 409].includes(r.status), 'the page gets an answer it can show', [r.status, r.text]);
      let mine = null; if (r.status === 202) mine = await follow(r.data.job.id, { ms: 200_000 });
      const theirs = await other.ends; check(theirs.code === 0 && await healthy() && await answers() === 'D' && sha() === to, 'GitHub was not disturbed', theirs.out.slice(-900));
      say(mine?.last ?? 'refused');
    }],
    ['GitHub, and the lock hangs', async () => {
      const lock = root(`grep -oE '[^ "'"'"']*lock[^ "'"'"']*' ${APP}/.github/workflows/deploy.yml | sort -u`).out; say('locks named in deploy.yml:', lock);
      const r = user('ls -la ~/sid-be/data/care | head -20'); say(r.out);
      const file = [`${APP}/data/care/lock`, `${APP}/data/care/.lock`, `${APP}/data/care.lock`].find(there); check(file, 'the file of the lock is found'); if (!file) return;
      const hangs = spawn('sudo', ['-u', 'ubuntu', 'flock', file, 'sleep', '900'], { stdio: 'ignore' }); await sleep(500);
      release('E'); const script = github(), soon = script.replace(/\b360\b/g, '4').replace(/-w ?\d+/g, '-w 4');
      check(soon !== script, 'the time it waits is found in the steps');
      const a = await deployOfGithub(soon).ends; check(a.code !== 0 && await answers() === 'D', 'a young lock: it gives up in clear words, and changes nothing', [a.code, a.took, a.out.slice(-600)]); say(a.out.slice(-400));
      root(`touch -d '70 minutes ago' ${file}`);
      const b = await deployOfGithub(soon).ends; check(b.code === 0 && await healthy() && await answers() === 'E', 'a lock that hangs: it goes on', [b.code, b.took, b.out.slice(-600)]);
      hangs.kill(); root('pkill -f "[s]leep 900"');
    }],
  ],
  start: [
    ['A version that does not start, and has one more process', async () => {
      await ready(); env = environments();
      await broken('no-start', () => { edit('api.js', first("throw new Error('made to fail');")); edit('ecosystem.config.cjs', (s) => s.replace('  apps: [', "  apps: [\n    { name: 'sid-be-extra', script: 'consumers/index.js', cwd: '/home/ubuntu/sid-be' },")); }, { code: 'WENT_BACK', away: 60 });
      surroundings('went back');
    }],
    // The file PM2 starts is another one than the program. What fails in it ends nothing, so only silence tells of it.
    ['A version whose first file already fails', async () => { await broken('no-first-file', () => edit('server.js', firstOfAll("throw new Error('made to fail');")), { code: 'WENT_BACK', away: 150 }); }],
    ['After that, a good one', () => good('B')],
  ],
  late: [
    ['A version that answers, and dies some seconds later', async () => { await ready(); env = environments(); await broken('dies-later', () => edit('api.js', first('setTimeout(() => process.exit(1), 9000);')), { code: 'WENT_BACK' }); }],
    ['After that, a good one', () => good('B')],
    ['A version that needs 40 seconds to start', async () => { await good('slow', () => edit('api.js', first('await new Promise((done) => setTimeout(done, 40_000));'))); }],
  ],
  answer: [
    ['A version that says it is not well', async () => { await ready(); env = environments(); await broken('not-well', () => edit('controllers/health/index.js', (s) => s.replace("}, 'not-well')", "}, 'not-well', 500)")), { code: 'WENT_BACK' }); }],
    ['A version that is well and can not read its database', async () => { await broken('no-database', () => edit('controllers/chess/index.js', (s) => s.replace(/(export const listLiveMatches = \(req, res\) => \{\n\s*try \{)/, "$1 throw new Error('made to fail');")), { code: 'WENT_BACK' }); }],
    ['A version whose consumer does not run', async () => { await broken('no-consumer', () => edit('consumers/consumer.js', first("throw new Error('made to fail');")), { code: 'WENT_BACK' }); }],
  ],
  install: [
    ['A package that does not exist, and no network', async () => {
      await ready(); env = environments();
      root('iptables -I OUTPUT -m owner --uid-owner ubuntu ! -o lo -j REJECT && ip6tables -I OUTPUT -m owner --uid-owner ubuntu ! -o lo -j REJECT');
      check(user('curl -sS -m 5 https://registry.npmjs.org/ >/dev/null').code !== 0, 'the network is away');
      await broken('no-package', () => edit('package.json', (s) => s.replace('"ws":', '"this-package-is-made-up-and-not-there": "9.9.9",\n    "ws":')), { quiet: true });
    }],
    ['npm breaks off and leaves half of the packages, still no network', async () => {
      await broken('half-packages', () => edit('package.json', (s) => s.replace(/"postinstall": "[^"]*"/, '"postinstall": "rm -rf node_modules/express node_modules/ws node_modules/better-sqlite3; echo half > node_modules/cors/package.json; exit 1"')), { quiet: true });
    }],
    ['The API ends while npm is at work, PM2 starts it with the new files, and then npm fails', async () => {
      await broken('started-too-early', () => slower('sleep 21; exit 1;'), { code: 'WENT_BACK', during: async () => { await installing(); const was = pids()['sid-be']; user(`kill -9 ${was}`); await sleep(6000); say('it runs again as', pids()['sid-be'], 'instead of', was, 'and says', await answers()); } });
    }],
    ['npm seems to end well, and packages are missing', async () => {
      await broken('less-packages', () => edit('package.json', (s) => s.replace(/"postinstall": "[^"]*"/, '"postinstall": "rm -rf node_modules/express"')), { code: 'WENT_BACK' });
    }],
    ['With the network again, a good one', async () => { root('iptables -D OUTPUT 1; ip6tables -D OUTPUT 1'); await good('B'); }],
  ],
  files: [
    ['A file for PM2 that can not be read', async () => { await ready(); env = environments(); await broken('no-list', () => edit('ecosystem.config.cjs', (s) => `${s}\n}{ broken`)); }],
    ['A version without our script, and that does not start', async () => { await broken('no-script', () => { edit('app.js', (s) => `import './not-there.js';\n${s}`); fs.rmSync(`${WORK}/scripts/care.sh`, { force: true }); fs.writeFileSync(`${WORK}/scripts/other.sh`, ''); }, { code: 'WENT_BACK' }); await job('restart', ['sid-be-consumer']); }],
  ],
  middle: [
    ['The script is ended hard while npm is at work', async () => {
      await ready(); env = environments(); const was = await before(); release('B', () => slower('sleep 21;'));
      const r = await press('deploy'); await installing(); root("pkill -9 -f '[c]are.*work .*-deploy-'"); const end = await follow(r.data.job.id, { ms: 120_000 });
      check(end.end === 'failed' && end.last?.code === 'DIED', 'the page hears that it has ended, and not well', end.last); check(await answers() === was.answers && same(was.pids, pids()), 'the version before still runs', await answers());
      await sleep(1500); await ready(); await good('C', undefined, 'pressed again');
    }],
    ['Once more, then GitHub brings a good one, and then comes a broken one', async () => {
      release('D', () => slower('sleep 21;')); await ready(); const r = await press('deploy'); await installing(); root("pkill -9 -f '[c]are.*work .*-deploy-'"); await follow(r.data.job.id, { ms: 120_000 }); await sleep(1500);
      const to = release('E'), g = await deployOfGithub().ends; check(g.code === 0 && await healthy() && await answers() === 'E' && sha() === to, 'the one of GitHub runs', [g.code, g.out.slice(-600)]);
      await broken('no-start', () => edit('api.js', first("throw new Error('made to fail');")), { code: 'WENT_BACK' });      // back to that one, not to the one before it
    }],
  ],
  both: [
    ['Neither the new version nor the one before starts', async () => {
      await ready(); env = environments(); const was = await before();
      release('no-way-back', () => edit('api.js', first("throw new Error('made to fail');")));
      // Something outside of the code breaks at the same time: another program takes the port.
      const thief = spawn('bash', ['-c', `until ! ss -ltnH 'sport = :4001' | grep -q .; do sleep 0.02; done; exec python3 -c "
import socket,time
s=socket.socket(socket.AF_INET6); s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
while True:
    try: s.bind(('::',4001)); break
    except OSError: time.sleep(0.02)
s.listen(50); time.sleep(3000)"`], { stdio: 'ignore', detached: true });
      const r = await press('deploy'), id = r.data.job.id; say('started', r.status);
      for (let i = 0; i < 420 && !/"end"/.test(root(`tail -n 1 ${APP}/data/care/${id}.jsonl`).out); i += 1) await sleep(1000);
      const last = root(`tail -n 4 ${APP}/data/care/${id}.jsonl`).out; say(last);
      check(/"end":"failed"/.test(last) && /"code":"DOWN"/.test(last), 'it says honestly that no version answers', last);
      check(sha() === was.sha, 'the code of the version before is there'); check(same(saved(), was.saved), 'PM2 has written down what it had', saved());
      process.kill(-thief.pid, 'SIGKILL'); check(await healthy(90_000) || (user('pm2 restart sid-be >/dev/null'), await healthy(30_000)), 'with the port free again the version before comes back');
      await sleep(2000); await ready(); const now = (await look()).data; check(now.busy === null, 'no job hangs'); await good('B');
    }],
  ],
};
const which = process.argv[2]; if (!parts[which]) { console.error(Object.keys(parts).join(' ')); process.exit(2); }
await run([...parts[which], ['At the end', async () => { savedIsWhole('at the end'); noSecrets('at the end'); const left = root(`ls -A ${APP} | grep -iE "node_modules.|before|aside|backup|\\.old" ; ls /tmp | grep -iE "care.*sh|node_modules"`).out.trim(); check(!left, 'no copies are lying about', left); }]]);
