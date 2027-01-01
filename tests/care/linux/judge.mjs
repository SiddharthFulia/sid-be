// The room in which programs of visitors run, ordered from the settings: the real setup with real downloads,
// through the API as the page does it. Which machine this is, machine.sh has decided:
//
//   system   the user may become root, so the room lies in /opt
//   user     no root, the room lies in the home folder
//   small    no root and a disk of 3 GB: the set doesn't fit
//   all      root, and every compiler there is: how long the owner would wait for that

import { randomBytes } from 'node:crypto';
import { GOOD, SLUG } from '../../judge/code.mjs';
import { APP, H, ask, check, follow, freeBytes, healthy, job, logIn, look, noSecrets, onlyThis, picture, pids, press, quiet, ready, root, run, savedIsWhole, say, sleep, there, user } from './stand.mjs';

const kind = process.argv[2];
if (!['system', 'user', 'small', 'all'].includes(kind)) throw new Error('system, user, small or all');
const system = ['system', 'all'].includes(kind), J = system ? '/opt/sid-judge' : `${H}/.sid-judge`;
const UNITS = system ? '/etc/systemd/system' : `${H}/.config/systemd/user`;
const room = async () => (await ask('GET', '/admin/care/judge', { ms: 60_000 })).data;
const judge = (ids, more) => job('judge', ids, { ms: 1_500_000, ...more });
/** What runs of the setup itself. Each pattern leaves its own command line out. */
const setups = () => root("ps -eo pid=,args= | grep -E '[j]udge-setup\\.sh (install|plan|check|renew|look|undo|clock|switch)'").out.trim();
const workOf = (id) => root(`pgrep -f '[w]ork ${id}' | head -3`).out.trim().split('\n').filter(Boolean);
const units = () => root(`ls ${UNITS} 2>/dev/null | grep -iE 'sid-?judge'`).out.trim();
const nothingThere = (when) => check(!there(J) && !units(), `${when}: no folder of the room and no service of it`, [there(J), units()]);

/** Starts an install and waits until a line of it fits. Gives the id and everything it said so far. */
async function begun(rx, ids = ['install', 'small']) {
  await ready();
  const r = await press('judge', ids), id = r.data?.job?.id;
  if (!check(r.status === 202 && id, 'the setup begins', [r.status, r.text])) throw new Error('no setup');
  const file = `${APP}/data/care/${id}.jsonl`;
  for (let i = 0; i < 1200; i += 1) {
    const said = root(`cat ${file}`).out;
    if (rx.test(said) || /"end":/.test(said)) return { id, said };
    await sleep(250);
  }
  throw new Error('it did not get that far');
}
const endOf = (id) => JSON.parse(root(`tail -n 1 ${APP}/data/care/${id}.jsonl`).out || '{}');

let before = null, running = null;
/** As the page of a visitor asks: from our own address, with a key of the browser. */
const visitor = { token: null, careKey: null, ms: 60_000, headers: { origin: 'https://www.example.com', 'x-client-key': randomBytes(24).toString('base64url'), 'x-player': '1' } };
const offered = async () => (await ask('GET', '/judge/languages', visitor)).data;
/** The judge looks for its room again every thirty seconds. */
async function judging(when) {
  let now = null;
  for (let i = 0; i < 90 && !now?.ready; i += 1) { if (i) await sleep(1000); now = await offered(); }
  return check(now?.ready === true && now.languages.some((l) => l.id === 'js' && l.ready), `${when}: programs can run`, now);
}
async function runs(when) {
  const r = await ask('POST', '/judge/runs', { ...visitor, body: { lang: 'js', slug: SLUG, kind: 'submit', code: `${GOOD}\n// ${when}` } });
  if (!check(r.status === 202, `${when}: a program is taken`, [r.status, r.text])) return;
  const said = (await ask('GET', `/judge/runs/${r.data.id}/events?after=0`, visitor)).text;
  check(/"type":"done"/.test(said) && /"verdict":"accepted"/.test(said), `${when}: it runs in the real room, and all its tests are right`, said.slice(-1500));
}
const first = [
  ['Before the setup', async () => {
    await ready();
    const now = await room(); say({ ...now, tools: now.tools?.length });
    check(now.supported === true && now.state?.ready === false && now.root === system, 'the page hears that there is no room yet, and whether there is root', { ...now, tools: 0 });
    check(now.tools?.length > 20 && now.tools.every((t) => t.bytes > 0 && t.loadBytes > 0), 'and what could come');
    for (const [m, p, body] of [['GET', '/admin/care/judge'], ['POST', '/admin/care/jobs', { kind: 'judge', ids: ['install'] }]]) check((await ask(m, p, { token: null, body })).status === 401, `${m} ${p} without the login: 401`);
    const locked = await ask('POST', '/admin/care/jobs', { careKey: null, body: { kind: 'judge', ids: ['install'] } }); check(locked.status === 403, 'an order without the second key: 403', [locked.status, locked.text]);
    for (const ids of [[], ['clock'], ['state'], ['install', '../x'], ['install', 'small;id'], ['check', 'small'], ['install', 'python']]) { const r = await press('judge', ids); check(r.status >= 400 && r.status < 500, `${JSON.stringify(ids)}: refused`, [r.status, r.text]); }
    before = picture(); running = JSON.stringify(pids());
    for (const order of ['check', 'renew', 'switch-on']) { const r = await judge([order], { wants: 'failed' }); check(/not set up yet/.test(r.last?.say), `${order}: says that there is no room yet`, r.last); }
    nothingThere('after those');
  }],
  ['What would come', async () => {
    const r = await judge(['plan', 'small']);
    check(/Together \d+ MB more, free are \d+ MB/.test(r.words) && /to come/.test(r.words), 'how large it is and what is free', r.words);
    check(system === !/no administrator rights/.test(r.lines[0]?.say + r.lines[1]?.say), 'without root that is said before anything else', r.lines.slice(0, 2));
    const all = await judge(['plan', 'all']); check(/kotlin/.test(all.words), 'the large set has more in it', all.words.slice(0, 500));
    nothingThere('a plan'); onlyThis('a plan', before, picture());
  }],
  ['A disk that is too small', async () => {
    if (kind !== 'small') { const d = system ? '/' : H, take = freeBytes(d) - 2.6e9; if (take > 0) { const r = root(`fallocate -l ${Math.round(take)} ${system ? '/srv' : H}/filler`); check(r.code === 0, 'the disk is made small', r.all); } }
    say(`${Math.round(freeBytes(system ? '/opt' : H) / 1e6)} MB are free`);
    const r = await judge(['install', 'small'], { wants: 'failed' });
    check(r.code === 'NO_ROOM' && /MB/.test(r.last?.say) && /Nothing was changed/.test(r.last?.say), 'it says that there is too little room, and how much would be left', r.last);
    check(/Together \d+ MB more, free are \d+ MB/.test(r.words), 'and how much it needs', r.words);
    root(`rm -f /srv/filler ${H}/filler`); nothingThere('a refused setup');
    onlyThis('a refused setup', before, picture());
  }],
];

const rest = [
  ['Nobody works beside it, and it can be ended', async () => {
    const one = await begun(/\[2\/\d+\]/);
    for (const [k, ids] of [['clean', ['site-logs']], ['deploy', []], ['restart', ['all']], ['judge', ['check']]]) { const r = await press(k, ids); check(r.status === 409 && r.json?.code === 'BUSY' && r.data?.job?.id === one.id, `${k}: 409, and by whom`, [r.status, r.text]); }
    check((await room()).busy?.id === one.id, 'the page of the room hears it too');
    const own = workOf(one.id); check(own.length > 0, 'its process is found', own);
    root(`kill -TERM ${own[0]}`);
    for (let i = 0; i < 60 && !endOf(one.id).end; i += 1) await sleep(500);
    check(endOf(one.id).code === 'STOPPED', 'ended by somebody, and it says so', endOf(one.id));
    await sleep(1500); check(!setups(), 'nothing of the setup goes on', setups());
  }],
  ['Torn away in the middle', async () => {
    const two = await begun(/\[3\/\d+\]/), own = workOf(two.id);
    root(`kill -KILL ${own.join(' ')}`);
    // Either the setup goes on alone and keeps everybody else away, or it has ended and the way is free.
    let both = 0; for (let i = 0; i < 40; i += 1) { const was = setups(), r = await press('clean', ['site-logs']), is = setups(); if (r.status === 202 && was && is) both += 1; if (r.status === 202) { await quiet(); if (!is) break; } await sleep(500); }
    check(both === 0, 'no other job begins while the setup still works', both);
    for (let i = 0; i < 600 && setups(); i += 1) await sleep(500);
    check(!setups(), 'it ends by itself', setups());
    const now = await look(); check(now.status === 200 && now.data.busy === null, 'and nothing keeps the page busy', now.data?.busy);
  }],
  ['The setup goes on where it was', async () => {
    let r = await judge(['install', 'small'], { wants: null });
    if (r.code === 'MISSING' && /enable-linger/.test(r.last.say)) {
      check(false, 'the user may not switch on services without a login here, the owner would have to do that once over SSH', r.last);
      root('loginctl enable-linger ubuntu'); r = await judge(['install', 'small'], { wants: null });
    }
    check(r.end === 'done', 'the room is there', r.last); check(/there already/.test(r.words), 'what was there is not loaded again', r.words.slice(0, 800));
    const now = await room(); say(now.state);
    check(now.state?.ready === true && now.state.mode === kind, 'the page hears it', now.state); check(now.state?.daily === false, 'the daily renewal is off', now.state?.daily);
    check(there(J) && units().length > 0, 'folder and services are there', units());
  }],
  ['The judge takes the room up', async () => {
    await judging('after the setup, with nobody restarting anything'); await runs('after the setup');
    for (const mode of ['normal', 'force']) {
      await ready();
      const was = pids(), r = await press('restart', ['sid-be-judge'], mode === 'force' ? { mode } : {}), all = await follow(r.data?.job?.id, { ms: 300_000 }), is = pids();
      check(r.status === 202 && all.end === 'done', `${mode}: the judge is restarted`, [r.status, all.last]); say(all.words);
      check(was['sid-be-judge'] !== is['sid-be-judge'] && Object.keys(was).every((n) => n === 'sid-be-judge' || was[n] === is[n]), `${mode}: and nobody else`, [was, is]);
      await judging(`${mode}, afterwards`); await runs(`${mode}, afterwards`);
    }
    running = JSON.stringify(pids());
  }],
  ['Check, look, renew', async () => {
    await judge(['check']); await judge(['look']);
    const r = await judge(['renew']); const now = (await room()).state; say(r.last, now.lookedDays, now.renewals);
    check(now.lookedDays === 0 && now.ready === true, 'looked today, and the room is ready', now);
    const more = await judge(['install', 'py313']); check((await room()).state?.ready === true, 'one more compiler, and the room is ready', more.last);
  }],
  ['The switch and the clock', async () => {
    const clock = () => user(`cd ~/sid-be && node --input-type=module -e "import 'dotenv/config'; const c = (await import('./crons/judgeClock.js')).default; const job = await c.handler(); console.log('CLOCK ' + (job?.id ?? 'nothing')); process.exit(0);"`).all.split('\n').find((l) => l.startsWith('CLOCK'));
    check(clock() === 'CLOCK nothing', 'switched off: the clock does nothing');
    await judge(['switch-on']); check((await room()).state.daily === true, 'the switch is on, and the page shows it at once');
    const said = clock(); check(/^CLOCK \d{8}T\d{9}Z-judge-/.test(said), 'switched on: the clock starts a job', said);
    await quiet(600_000); const end = endOf(said.slice(6)); check(end.end === 'done', 'and that one is done', end);
    await judge(['switch-off']); check((await room()).state.daily === false, 'off again'); check(clock() === 'CLOCK nothing', 'and the clock does nothing');
  }],
  ['Away again', async () => {
    const r = await judge(['undo']); say(r.last); nothingThere('undone');
    for (let i = 0; i < 20 && setups(); i += 1) await sleep(500);
    check((await room()).state?.ready === false, 'the page hears it');
    check(!root("ps -eo user=,args= | grep -iE '[s]id-?judge|[w]arden\\.py|[r]unsc'").out.trim(), 'nothing of it runs', root("ps -eo pid=,user=,args= | grep -iE '[s]id-?judge|[w]arden\\.py|[r]unsc'").out);
    // Services of a user bring folders of their own along, and systemd leaves those.
    onlyThis('there and away again', before, picture(), { may: system ? [] : [new RegExp(`^${H}/\\.(config|local)(/|$)`)] });
  }],
];

const everything = [
  ['Every compiler', async () => {
    await ready(); running = JSON.stringify(pids());
    const free = freeBytes('/opt'), r = await judge(['install', 'all']);
    say(`${(r.took / 60_000).toFixed(1)} minutes, ${Math.round((free - freeBytes('/opt')) / 1e6)} MB of the disk`);
    check(r.took < 20 * 60_000, 'it takes less than half of the time a job has', r.took); check((await room()).state?.ready === true, 'the room is ready');
    const plan = await judge(['plan', 'all']); check(!/to come/.test(plan.words), 'nothing is missing', plan.words.slice(0, 1500));
    await judge(['undo']); nothingThere('undone');
  }],
];

await run([
  ...(kind === 'all' ? everything : first), ...(['system', 'user'].includes(kind) ? rest : []),
  ['At the end', async () => {
    check(JSON.stringify(pids()) === running, 'no program of the site was restarted', [running, pids()]); check(await healthy(5000), 'the API answers');
    savedIsWhole('with the room'); noSecrets('with the room'); await logIn();
    const logs = root(`cat ${APP}/data/care/*-judge-*.jsonl`).out; check(!/https?:\/\/|\/home\/ubuntu/.test(logs), 'no address and no folder of the user in a log', /.{80}(https?:\/\/|\/home\/ubuntu).{80}/.exec(logs)?.[0]);
  }],
]);
