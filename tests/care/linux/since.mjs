// Somebody uses a thing after the page has shown it, and then the button is pressed with what the page had on show.
// Nobody has said yes to that use, so the thing stays. And the other side: what nobody has used goes, at the latest
// with the second press, and our own look is no use.
//
//   sudo node since.mjs [each|rest]        after machine.sh, hidden.sh and ollama.sh; `each` is one kind of thing after the other

import fs from 'node:fs';
import { H, ask, check, follow, healthy, logIn, look, noSecrets, openCare, press, ready, root, run, savedIsWhole, say, sleep, there, unproved, user } from './stand.mjs';
import { body } from './shown.mjs';

const BLOBS = '/usr/share/ollama/.ollama/models/blobs', NODE = `${H}/.nvm/versions/node/v16.20.2`, NAME = `models--q${process.pid}--z${process.pid}`, MODEL = `${H}/.cache/huggingface/hub/${NAME}/blobs/one`, LIB = '/usr/lib/made-up/lib.so';
const TOOLS = `${H}/tools-of-mine`;
async function settled(ms = 240_000) {
  for (const from = Date.now(); ;) {
    const r = await look(); if (r.status !== 200) throw new Error(`GET /admin/care: ${r.status} ${r.text.slice(0, 300)}`);
    if (!r.data.advice.looking && r.data.advice.lookedAt) return r.data;
    if (Date.now() - from > ms) throw new Error(`it still looks: ${JSON.stringify(r.data.advice)}`);
    await sleep(700);
  }
}
const anew = async () => { user('pm2 restart sid-be >/dev/null'); await healthy(); await ready(); };
const fresh = async () => { await anew(); return settled(); };
const homeList = async () => { const r = await ask('GET', '/admin/care/home', { ms: 120_000 }); if (r.status !== 200) throw new Error(`home: ${r.status} ${r.text.slice(0, 200)}`); return r.data; };
const of = (d, id) => d.items.find((i) => i.id === id);
/** The button, with what the page has on show: `care`, and for the home folder `home`. */
async function button(kind, ids, care, home) {
  await ready();
  const { kind: k, ids: these, ...more } = body(kind, ids, care, home), r = await press(k, these, more);
  if (r.status !== 202) return { status: r.status, end: null, words: r.text.slice(0, 300), last: null };
  return { status: r.status, ...await follow(r.data.job?.id, { ms: 600_000 }) };
}
const aged = () => root(`find /usr/share/ollama/.ollama ${H}/.ollama ${NODE} ${H}/.cache/huggingface/hub/${NAME} /usr/lib/made-up ${TOOLS} ${H}/notes-of-mine /var/crash -type f -exec touch -d '90 days ago' {} + 2>/dev/null; true`);

/** Ruled on 2 January: no reason to hold a release back, but it is written down here. */
const limit = (ok, what, detail) => (ok ? check(true, what) : say('LIMIT', what, detail));
/** Each thing: how it is there, how somebody uses it, and whether what was used is still there. */
const THINGS = {
  ollama: { on: () => { if (!there(BLOBS) || !there('/usr/local/bin/ollama')) root('bash tests/care/linux/ollama.sh', { ms: 300_000 }); }, use: () => root(`cat ${BLOBS}/* > /dev/null`), stays: () => there(BLOBS) && there('/usr/local/bin/ollama') },
  'old-node': { on: () => { if (!there(`${NODE}/bin/node`)) user(`mkdir -p ${NODE}/bin ${NODE}/lib/node_modules/npm && cp ${H}/.nvm/versions/node/v22.22.2/bin/node ${NODE}/bin/node && echo '{}' > ${NODE}/lib/node_modules/npm/package.json`); }, use: () => user(`${NODE}/bin/node -e 0`), stays: () => there(`${NODE}/bin/node`) },
  'old-models': { on: () => { if (!there(MODEL)) { user(`mkdir -p ${MODEL.replace(/\/[^/]+$/, '')} && head -c 30000000 /dev/urandom > ${MODEL}`); } }, use: () => user(`cat ${MODEL} > /dev/null`), stays: () => there(MODEL) },
  'old-packages': { on: () => {}, use: () => root(`cat ${LIB} > /dev/null`), stays: () => there(LIB), once: true },
  'crash-dumps': { on: () => root('mkdir -p /var/crash; [ -e /var/crash/_usr_bin_made-up.1000.crash ] || head -c 5000000 /dev/urandom > /var/crash/_usr_bin_made-up.1000.crash'), use: () => root('head -c 3000000 /dev/urandom > /var/crash/_usr_bin_new.1000.crash'), stays: () => there('/var/crash/_usr_bin_new.1000.crash'), off: () => root('rm -f /var/crash/_usr_bin_new.1000.crash') },
  'docker-unused': { docker: true, on: () => root("docker image inspect care/left:1 >/dev/null 2>&1 || { head -c 20000000 /dev/urandom > /tmp/left; tar -C /tmp -c left | docker import - care/left:1 >/dev/null; }"), use: () => root('echo new > /tmp/new; tar -C /tmp -c new | docker import - care/fresh:1 >/dev/null'), stays: () => root('docker image inspect care/fresh:1 >/dev/null 2>&1').code === 0, off: () => root('docker rmi care/fresh:1 >/dev/null 2>&1; true') },
};
const docker = () => root('docker info >/dev/null 2>&1').code === 0;
const HOW = {
  'at once': async () => {},
  'after the server has looked again': async (d) => { const r = await button('clean', ['join-uploads'], d); say('something else was cleaned meanwhile:', r.end, r.last?.say); await settled(); },
  'after a restart of the server': anew,
};
const lying = (on) => (on ? user(`mkdir -p ${TOOLS}; printf '#!/bin/sh\\ncurl -s http://127.0.0.1:11434/api/tags\\n' > ${TOOLS}/sum.sh; printf 'nvm use 16\\n' > ${TOOLS}/run.sh`) : user(`rm -rf ${TOOLS}`));

const used = [];
for (const [id, t] of Object.entries(THINGS)) for (const sign of ['ollama', 'old-node'].includes(id) ? [false, true] : [false]) for (const [how, between] of Object.entries(HOW)) {
  if (t.once && how !== 'at once') continue;
  used.push([`${id}${sign ? ', and a script names it' : ''}: used since it was shown, pressed ${how}`, async () => {
    if (t.docker && !docker()) { unproved(`${id}: no Docker here`); return; }
    t.on(); lying(sign); aged();
    const d = await fresh(), i = of(d, id); say(i);
    if (!i?.can) { check(false, `${id}: it can go before`, i); return; }
    await sleep(2100); t.use(); await between(d); await sleep(300);
    const r = await button('clean', [id], d); say(r.words);
    check(t.stays(), `${id}, shown as ${i.advice?.verdict}, pressed ${how}: what somebody has used stays`, [r.status, r.end, r.last]);
    check(r.status === 202 && r.end !== null && /\S/.test(r.last?.say ?? ''), 'and the page is told how it ended', [r.status, r.end, r.last]);
    t.off?.(); lying(false);
  }]);
}
// Nobody has used it: a button that never works is the second worst.
const free = [];
for (const [id, sign] of [['old-node', true], ['ollama', true], ['ollama', false], ['old-models', false]]) for (const [how, between] of Object.entries(HOW)) free.push([`${id}${sign ? ', and a script names it' : ''}: nobody has used it, pressed ${how}`, async () => {
  const t = THINGS[id]; t.on(); lying(sign); aged();
  const d = await fresh(); await sleep(1100); await between(d);
  let r = await button('clean', [id], d), n = 1; say('first press:', r.end, r.words);
  if (r.end !== 'done') { n = 2; const now = await settled(); r = await button('clean', [id], now); say('second press, with the new state:', r.end, r.words); }
  check(r.end === 'done' && !t.stays(), `${id}: it goes, with press ${n}`, [r.status, r.last]);
  if (how === 'at once') check(n === 1, 'and with the first one', n);
  lying(false);
}]);

const EACH = process.argv[2] === 'each', REST = process.argv[2] === 'rest', before = ['Before', async () => { await logIn(); await openCare(); say(root("grep ' / / ' /proc/self/mountinfo").out); }], orders = [
  ['Our own look is no use of the home folder', async () => {
    user(`mkdir -p ~/notes-of-mine ${TOOLS}; head -c 3000000 /dev/urandom > ~/notes-of-mine/a.bin; printf '#!/bin/sh\\necho hello\\n' > ~/notes-of-mine/run.sh; printf '{"a":1}\\n' > ~/notes-of-mine/settings.json; printf 'a=1\\n' > ~/notes-of-mine/x.conf; printf 'a: 1\\n' > ~/notes-of-mine/compose.yml; printf 'A=1\\n' > ~/notes-of-mine/.env`);
    aged(); await fresh(); await homeList(); const d = await fresh(), h = await homeList(), i = h.items.find((x) => x.name === 'notes-of-mine'); say(i);
    say('the times of its files', root(`find ${H}/notes-of-mine -type f -printf '%AY-%Am-%Ad %TY-%Tm-%Td %f\\n'`).out);
    limit(i.advice?.lastUsedAt === null || Date.now() - Date.parse(i.advice?.lastUsedAt) > 50 * 86400e3, 'after two looks its last use is still three months ago', i.advice);
    let r = await button('trash', [i.key], d, h); limit(r.end === 'done', 'and it goes into the trash with the first press', [r.status, r.last]);
    if (r.end !== 'done') { const now = await fresh(), l = await homeList(); r = await button('trash', [l.items.find((x) => x.name === 'notes-of-mine').key], now, l); check(r.end === 'done', 'it goes with the second press', [r.status, r.last]); }
    const e = await button('empty-trash', [], await settled(), await homeList()); check(e.end === 'done' && !root(`find ${H} -name a.bin -path '*notes-of-mine*'`).out.trim(), 'and out of it', [e.status, e.last]);
  }],
  ['The home folder and its trash: used since it was shown', async () => {
    for (const how of Object.keys(HOW)) {
      user(`mkdir -p ~/notes-of-mine; head -c 3000000 /dev/urandom > ~/notes-of-mine/a.bin`); aged();
      let d = await fresh(), h = await homeList(), i = h.items.find((x) => x.name === 'notes-of-mine'); say(how, i);
      await sleep(2100); user('cat ~/notes-of-mine/a.bin > /dev/null'); await HOW[how](d);
      const r = await button('trash', [i.key], d, h); say('into the trash:', r.end, r.words, r.last);
      check(there(`${H}/notes-of-mine/a.bin`), `read since it was shown, pressed ${how}: it isn't put away`, [r.status, r.last]);
      if (there(`${H}/notes-of-mine`)) { aged(); d = await fresh(); h = await homeList(); const t = await button('trash', [h.items.find((x) => x.name === 'notes-of-mine').key], d, h); check(t.end === 'done', 'nobody has used it: it goes', [t.status, t.last]); }
      const at = () => root(`find ${H} -name a.bin -path '*notes-of-mine*'`).out.trim(); root(`find ${H} -name a.bin -path '*notes-of-mine*' -exec touch -d '90 days ago' {} +`);
      d = await fresh(); h = await homeList(); say('the trash', h.trash); await sleep(2100); root(`cat '${at()}' > /dev/null`); await HOW[how](d);
      const e = await button('empty-trash', [], d, h); say('emptied:', e.end, e.words, e.last); check(at() !== '', `read in the trash since it was shown, pressed ${how}: it is still there`, [e.status, e.last]);
      root(`find ${H} -name a.bin -path '*notes-of-mine*' -exec touch -d '90 days ago' {} +`); d = await fresh(); h = await homeList(); const z = await button('empty-trash', [], d, h); check(z.end === 'done' && at() === '', 'and when nobody has, it can be emptied', [z.status, z.last]);
    }
  }],
  ['A trash with many things', async () => {
    user('for i in $(seq 1 45); do mkdir -p ~/many-$i; echo $i > ~/many-$i/a; done'); await sleep(2100); let h = await homeList(); const key = (n) => h.items.find((x) => x.name === n)?.key;
    const first = await button('trash', [key('many-1')], await settled(), h); check(first.end === 'done', 'one of them goes into the trash', first.last);
    const bin = root(`ls -d ${H}/.care-trash/*-many-1`).out.trim(), stamp = bin.split('/').pop().replace(/many-1$/, ''); user(`for i in $(seq 2 45); do mv ~/many-$i ~/.care-trash/${stamp}many-$i; done`); await sleep(31_000);
    h = await homeList(); say('in the trash:', h.trash.length); check(h.trash.length >= 45, 'the page shows all of them', h.trash.length);
    const e = await button('empty-trash', [], await settled(), h); check(e.end === 'done' && !root(`ls ${H}/.care-trash 2>/dev/null`).out.trim(), 'and one press empties it', [e.status, e.words, e.last]);
  }],
  ['Something new, and times of tomorrow', async () => {
    const d = await fresh(); await sleep(1100); user(`mkdir -p ~/notes-of-mine; head -c 2000000 /dev/urandom > ~/notes-of-mine/a.bin; touch -d '+400 days' ~/notes-of-mine/a.bin`); await fresh(); const h = await homeList(), i = h.items.find((x) => x.name === 'notes-of-mine'); say(i);
    const r = await button('trash', [i.key], await settled(), h); limit(r.end === 'done', 'a file with a time of next year does not hold it for ever', [r.status, r.last, d.advice.lookedAt]); await button('empty-trash', [], await settled(), await homeList());
  }],
  ['A time that is none', async () => {
    for (const bad of ['tomorrow', 5, {}, [], '', '2027-13-45T00:00:00.000Z', new Date(Date.now() + 86400e3).toISOString(), '2027-01-02T00:00:00.000Z; id']) { const r = await press('clean', ['pip-cache'], { lookedAt: bad }); check(r.status === 400, `${JSON.stringify(bad)}: 400`, [r.status, r.text.slice(0, 200)]); if (r.status === 202) await follow(r.data.job?.id, {}); }
    for (const bad of ['x', [], { ollama: 'remove' }, { ollama: { verdict: 'remove; id', lastUsedAt: null } }, { ollama: { verdict: 'remove', lastUsedAt: '$(id)' } }, { __proto__: null, constructor: { verdict: 'remove', lastUsedAt: null } }]) { const r = await press('clean', ['ollama'], { lookedAt: new Date(0).toISOString(), shown: bad }); say(JSON.stringify(bad), r.status, r.text.slice(0, 160)); if (r.status === 202) await follow(r.data.job?.id, {}); check(THINGS.ollama.stays(), 'nothing is taken on such words', r.status); THINGS.ollama.on(); }
    const plain = await press('clean', ['ollama'], { lookedAt: undefined }); check(plain.status === 400 && /OLD_LOOK/.test(plain.text), 'a page that says nothing of what it has on show is refused', [plain.status, plain.text.slice(0, 200)]); if (plain.status === 202) await follow(plain.data.job?.id, {});
    // The server has just begun, and the page shows that nobody has looked yet. What was used since then stays, what was not may go: that is the owner's word.
    THINGS.ollama.on(); aged(); await anew(); const now = (await look()).data; say('on show:', of(now, 'ollama'), now.advice.lookedAt, now.at); await sleep(2100); THINGS.ollama.use(); const r = await button('clean', ['ollama'], now); say(r.status, r.words, r.last); check(THINGS.ollama.stays(), 'pressed before the first look had ended: what was used since stays', [r.status, r.last]);
  }],
  ['Several with one press, and one of them was used since', async () => {
    THINGS.ollama.on(); THINGS['old-node'].on(); THINGS['old-models'].on(); aged(); const d = await fresh(), ids = d.items.filter((i) => i.can && i.sizeBytes > 1e6).map((i) => i.id), before = ids.map((id) => [id, of(d, id).sizeBytes]); say(before);
    await sleep(2100); THINGS['old-node'].use(); const r = await button('clean', ids, d); say(r.end, r.words, r.last);
    check(r.end === 'failed' && r.last?.used === true, 'it says that one was used', [r.status, r.last]); check(THINGS.ollama.stays() && THINGS['old-node'].stays() && THINGS['old-models'].stays(), 'and nothing at all went');
    const now = await settled(), second = now.items.filter((i) => i.can && ids.includes(i.id) && i.id !== 'old-node').map((i) => i.id), z = await button('clean', second, now); say('without that one:', z.end, z.last); check(z.end === 'done' && THINGS['old-node'].stays(), 'without that one the rest goes', [z.status, z.last]);
  }],
];
const few = (list) => (process.argv[2] === 'few' ? list.filter(([title]) => /^(old-models|old-packages|docker-unused|A trash with many|A time that is none)/.test(title)) : list);
await run([before, ...few(EACH ? [] : orders), ...few(REST ? [] : used), ...few(EACH ? [] : free), ['At the end', async () => { savedIsWhole('after all of it'); noSecrets('after all of it'); say(fs.readdirSync(H)); }]]);

