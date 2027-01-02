// Images, packages and models that are really there, really used after the page has shown them, and then the button is
// pressed with what the page had on show. With the Docker and the apt of the machine, nothing is pretended.
//
//   sudo node real.mjs each | several        after machine.sh; it makes its own things and checks that they are as they should be
//
// The names are made when it runs: this file lies in the folder of the site, and a name that stands in it is a name in its code.

import { H, ask, check, follow, healthy, logIn, look, noSecrets, openCare, press, ready, root, run, savedIsWhole, say, sleep, there, user } from './stand.mjs';
import { body } from './shown.mjs';

const TAG = `z${process.pid}q`, TOOL = `/usr/bin/${TAG}tool`, LIB = `/usr/lib/${TAG}/lib${TAG}.so`, PACKAGE = `${TAG}-pack`;
const HUB = `${H}/.cache/huggingface/hub/models--${TAG}--${TAG}left`, MODEL = `${HUB}/blobs/one`, USED = `care/${TAG}used:1`, IDLE = `care/${TAG}idle:1`, NEW = `care/${TAG}new:1`;
const broken = (what, detail) => { throw new Error(`PREPARATION, not the script: ${what} ${JSON.stringify(detail ?? '').slice(0, 900)}`); };
const must = (line, what, more) => { const r = root(line, more); if (r.code !== 0) broken(what, r.all.slice(-700)); return r.out.trim(); };
const of = (d, id) => d.items.find((i) => i.id === id);

async function looked(after) {      // a whole look that began after this moment
  for (const from = Date.now(); ;) {
    const r = await look(); if (r.status !== 200) throw new Error(`GET /admin/care: ${r.status} ${r.text.slice(0, 300)}`);
    if (!r.data.advice.looking && Date.parse(r.data.advice.lookedAt) > after) return r.data;
    if (Date.now() - from > 240_000) broken('there was no new look', r.data.advice);
    await sleep(700);
  }
}
const anew = async () => { user('pm2 restart sid-be >/dev/null'); await healthy(); await ready(); };
const fresh = async () => { const from = Date.now(); await anew(); return looked(from); };
async function button(ids, care) {
  await ready();
  const { kind, ids: these, ...more } = body('clean', ids, care), r = await press(kind, these, more);
  if (r.status !== 202) return { status: r.status, end: null, words: r.text.slice(0, 300), last: null };
  return { status: r.status, ...await follow(r.data.job?.id, { ms: 900_000 }) };
}

/* ── The things ── */
function makeOnce() {
  must('systemctl start docker && docker info >/dev/null', 'Docker does not run');
  must(`set -e; printf '#include <unistd.h>\\nint main(int n, char **a){ if (n > 1) return 0; for(;;) pause(); }\\n' > /root/w.c; gcc -static -O1 -o /root/wait /root/w.c`, 'the program of the images');
  must(`set -e; d=$(mktemp -d); mkdir -p $d/DEBIAN $d/usr/bin $d/usr/lib/${TAG}; printf 'int ${TAG}(void){return 7;}\\n' > /root/l.c; gcc -shared -fPIC -o $d${LIB} /root/l.c; head -c 6000000 /dev/urandom > $d/usr/lib/${TAG}/data
    printf 'int main(void){return 0;}\\n' > /root/t.c; gcc -O1 -o $d${TOOL} /root/t.c
    printf 'Package: ${PACKAGE}\\nVersion: 1.0\\nArchitecture: %s\\nMaintainer: test <test@example.com>\\nInstalled-Size: 6000\\nDescription: made up\\n' "$(dpkg --print-architecture)" > $d/DEBIAN/control
    chmod 755 $d $d/DEBIAN; dpkg-deb -b $d /root/pack.deb`, 'the package');
  // What the machine itself no longer needs is not what this is about, and kernels would go first.
  say('what the machine itself has on the list, kept from now on:', must(`l=$(apt-get -s autoremove | awk '/^Remv/{print $2}'); [ -z "$l" ] || apt-mark manual $l >/dev/null; echo $l`, 'the list of the machine'));
}
const image = (name, bytes) => must(`set -e; d=$(mktemp -d); cp /root/wait $d/wait; head -c ${bytes} /dev/urandom > $d/data; tar -C $d -c . | docker import -c 'CMD ["/wait"]' - ${name}; rm -rf $d`, `the image ${name}`);
const has = (name) => root(`docker image inspect ${name} >/dev/null 2>&1`).code === 0;
const installed = () => root(`dpkg-query -W -f='\${Status}' ${PACKAGE} 2>/dev/null`).out.includes('install ok installed') && there(TOOL) && there(LIB);
const readAt = (p) => Number(must(`stat -c %X '${p}'`, `the time of ${p}`));

let came = false;      // the image NEW, after the page was shown
const KINDS = {
  'docker-unused': {
    on() {
      root(`docker rm -f $(docker ps -aq --filter ancestor=${USED}) >/dev/null 2>&1; docker rmi ${NEW} >/dev/null 2>&1`);
      came = false; if (has(NEW)) broken('the image that comes later is there already');
      if (!has(USED)) image(USED, 20_000_000); if (!has(IDLE)) image(IDLE, 15_000_000);
      for (const n of [USED, IDLE]) { if (!has(n)) broken('the image is not there', n); const by = must(`docker ps -aq --filter ancestor=${n}`, 'the containers'); if (by) broken('a container has the image already', [n, by]); }
    },
    stays: () => has(USED) && (!came || has(NEW)), gone: () => !has(USED) && !has(IDLE),
    uses: {
      'a container of it was started and runs': () => { must(`docker run -d --name ${TAG}c ${USED}`, 'the container'); if (!must(`docker ps -q --filter ancestor=${USED}`, 'the containers')) broken('the container does not run'); },
      'a container of it has run and stands there': () => { must(`docker run --name ${TAG}d ${USED} /wait x`, 'the container'); },
      'a container of it has run and is gone (--rm)': () => { must(`docker run --rm ${USED} /wait x`, 'the container'); say('Docker itself still knows of it:', must(`docker events --since 30s --until 0s --filter type=container --format '{{.Time}} {{.Action}} {{index .Actor.Attributes "image"}}'`, 'the events')); },
      'another image came': () => { image(NEW, 5_000_000); if (!has(NEW)) broken('the new image is not there'); came = true; },
    },
  },
  'old-packages': {
    on() {
      if (there(SERVED)) root(`dpkg --purge ${PACKAGE}-served`);
      if (!installed()) must('dpkg -i /root/pack.deb', 'dpkg');
      must(`apt-mark auto ${PACKAGE}; touch -d '90 days ago' ${TOOL} ${LIB} /usr/lib/${TAG}/data`, 'the marks');
      const list = must("apt-get -s autoremove | awk '/^Remv/{print $2}'", 'the list'); if (list !== PACKAGE) broken('it is not the only one on the list of apt', list);
      if (!installed()) broken('the package is not there');
    },
    stays: installed, gone: () => !installed() && !there(TOOL),
    uses: {
      'its tool was run': () => { const from = Math.floor(Date.now() / 1000); must(TOOL, 'the tool'); if (readAt(TOOL) < from) broken('the disk has not noticed the use', readAt(TOOL)); },
      'its library was loaded by a program that has ended': () => { const from = Math.floor(Date.now() / 1000), said = must(`python3 -c "import ctypes; print(ctypes.CDLL('${LIB}').${TAG}())"`, 'the library'); if (said !== '7' || readAt(LIB) < from) broken('the library was not loaded', [said, readAt(LIB)]); },
    },
  },
  'old-models': {
    on() {
      if (!there(MODEL)) user(`mkdir -p ${HUB}/blobs && head -c 30000000 /dev/urandom > ${MODEL}`);
      root(`find ${H}/.cache/huggingface ${H}/.cache/torch -type f -exec touch -d '90 days ago' {} + 2>/dev/null`);
      if (!there(MODEL)) broken('the model is not there'); const named = root(`grep -rIl --exclude-dir=node_modules --exclude-dir=.git '${TAG}left' ${H}/sid-be | head -3`).out.trim(); if (named) broken('the code names the model', named);
    },
    stays: () => there(MODEL), gone: () => !there(HUB),
    uses: { 'it was read': () => { const from = Math.floor(Date.now() / 1000); user(`python3 -c "open('${MODEL}', 'rb').read()"`); if (readAt(MODEL) < from) broken('the disk has not noticed the use', readAt(MODEL)); } },
  },
};
/** All as it was, the page shows it, and it says that it can go. */
async function onShow(...ids) {
  for (const id of ids) KINDS[id].on();
  const d = await fresh();
  for (const id of ids) { const i = of(d, id); say(id, 'on show:', i?.sizeBytes, i?.can, i?.why, i?.advice); if (!i?.can || !(i.sizeBytes > 5e6) || !i.advice) broken(`the page does not offer ${id}`, i); }
  await sleep(2100); return d;
}
const HOW = {
  'at once': async () => {},
  'after the server has looked again': async (d) => { const from = Date.now(), r = await button(['join-uploads'], d); say('something else was cleaned meanwhile:', r.end, r.last?.say); const now = await looked(from); say('the new look:', now.advice.lookedAt); },
  'after a restart of the server': anew,
};

const each = [], several = [];
for (const [id, kind] of Object.entries(KINDS)) {
  for (const [what, use] of Object.entries(kind.uses)) for (const [how, between] of Object.entries(HOW)) each.push([`${id}: ${what}, pressed ${how}`, async () => {
    const d = await onShow(id); use(); await between(d); await sleep(1100);
    const r = await button([id], d); say(r.end, '|', r.words, '|', r.last);
    say('the images after it:', id === 'docker-unused' ? root('docker images -a --format "{{.Repository}} {{.Size}}"').out.trim().split('\n') : '-'); check(kind.stays(), `${id}: ${what}, pressed ${how}: what somebody has used is still there`, [r.status, r.end, r.last]);
    check(r.status === 202 && r.end !== null && /\S/.test(r.last?.say ?? ''), 'and the page is told how it ended', [r.status, r.end, r.last]);
  }]);
  each.push([`${id}: nobody has used it`, async () => {
    const d = await onShow(id), r = await button([id], d); say(r.end, '|', r.words, '|', r.last);
    check(r.end === 'done' && kind.gone(), `${id}: and when nobody has used it, it goes with the first press`, [r.status, r.last]);
  }]);
}
const ALL = Object.keys(KINDS), USES = { 'docker-unused': 'another image came', 'old-packages': 'its library was loaded by a program that has ended', 'old-models': 'it was read' };
for (const id of ALL) for (const [how, between] of Object.entries(HOW)) several.push([`All three with one press, ${id} was used since, pressed ${how}`, async () => {
  const d = await onShow(...ALL); KINDS[id].uses[USES[id]](); await between(d); await sleep(1100);
  const r = await button(ALL, d); say(r.end, '|', r.words, '|', r.last);
  check(r.end === 'failed', 'the order is not carried out', [r.status, r.last]);
  for (const other of ALL) check(KINDS[other].stays(), `${other} is still there`, r.last);
  check(has(IDLE), 'and so is the image nobody has used');
}]);
several.push(['All three with one press, and nobody has used one', async () => {
  const d = await onShow(...ALL), r = await button(ALL, d); say(r.end, '|', r.words, '|', r.last);
  check(r.end === 'done', 'it is done', [r.status, r.last]); for (const id of ALL) check(KINDS[id].gone(), `${id} is gone`);
}]);

/** What the folder of the containers notices: that is how the script knows of a container that has left nothing behind. */
async function folder() {
  const at = must("stat -c '%n' $(docker info -f '{{.DockerRootDir}}')/containers", 'the folder of the containers'), when = () => must(`stat -c '%y' '${at}'`, 'its time'); say(at);
  if (!has(USED)) image(USED, 20_000_000);
  const see = async (what, line) => { const a = when(); await sleep(1100); must(line, what); const b = when(); say(a === b ? 'stays the same:' : 'CHANGES:', what, a, b); return a !== b; };
  check(await see('docker run --rm', `docker run --rm ${USED} /wait x`), 'a container that leaves nothing behind changes the time of the folder');
  await see('docker create', `docker create --name ${TAG}f ${USED}`);
  await see('docker start of one that exists', `docker start ${TAG}f`);
  await see('docker kill', `docker kill ${TAG}f`);
  await see('a restart of Docker with a stopped container', 'systemctl restart docker && docker info >/dev/null');
  await see('docker ps, images, system df', 'docker ps -a; docker images -a; docker system df');
  await see('docker rm', `docker rm -f ${TAG}f`);
}

/* ── Who reads what nobody uses ── */
const VERSION = `${H}/.nvm/versions/node/v17.9.1`, THING = `${H}/${TAG}things`, LAID = `${H}/${TAG}laid`, LONG = 80 * 86_400;
// Scripts and settings in the home folder are read by the look on purpose, and of them only the time of writing counts.
// A program that the unit of its own package names is read as well, also when that unit is switched off: a known limit, so it is printed and not asked.
const NAMED = 'a package with a unit that is off', ON_PURPOSE = /\.(sh|json|yml)$/, SERVED = `/usr/bin/${TAG}served`, UNIT = `/usr/lib/systemd/system/${TAG}served.service`, CONF = `/etc/${TAG}served.conf`, WRAP = `/usr/bin/${TAG}wrap`;
/** Of each kind the card judges: the folders and files that somebody could have used. */
const JUDGED = {
  'old-packages': () => [TOOL, `/usr/lib/${TAG}`], 'old-node': () => [VERSION], 'old-models': () => [HUB], [NAMED]: () => [SERVED, WRAP], ollama: () => ['/usr/share/ollama/.ollama/models', `${H}/.ollama/history`],
  home: () => [THING], trash: () => [must(`find ${H} -maxdepth 4 -name '*${TAG}laid*' -prune -print | head -1`, 'the place in the trash') || broken('it is not in the trash')],
};
/** A look at a thing must not read its files: the disk would call that a use, and a real one within a day would leave no trace. */
async function reader() {
  KINDS['old-packages'].on(); KINDS['old-models'].on();
  user(`set -e; mkdir -p ${VERSION}/bin ${VERSION}/lib/node_modules/npm; cp ~/.nvm/versions/node/v22.22.2/bin/node ${VERSION}/bin/node; echo '{"name":"npm"}' > ${VERSION}/lib/node_modules/npm/package.json
    for d in ${THING} ${LAID}; do mkdir -p $d/deep/er; for f in notes.txt list.csv photo.jpg data.bin deep/er/one; do head -c 300000 /dev/urandom > $d/$f; done; echo 'plain words' > $d/words; printf 'echo hello\\n' > $d/run.sh; echo '{"a":1}' > $d/a.json; echo 'a: 1' > $d/a.yml; done`);
  must(`set -e; d=$(mktemp -d); mkdir -p $d/DEBIAN $d/usr/bin $d/etc $d/usr/lib/systemd/system; cp /root/t.c /root/s.c; gcc -O1 -o $d${SERVED} /root/s.c; printf '#!/bin/sh\\nexec ${SERVED}\\n' > $d${WRAP}; chmod 755 $d${WRAP}
    echo 'made = up' > $d${CONF}; printf '[Unit]\\nDescription=made up\\n[Service]\\nExecStart=${WRAP}\\nExecStartPre=${SERVED}\\n[Install]\\nWantedBy=multi-user.target\\n' > $d${UNIT}
    printf 'Package: ${PACKAGE}-served\\nVersion: 1.0\\nArchitecture: %s\\nMaintainer: test <test@example.com>\\nInstalled-Size: 200\\nDescription: made up\\n' "$(dpkg --print-architecture)" > $d/DEBIAN/control
    chmod 755 $d $d/DEBIAN; dpkg-deb -b $d /root/served.deb; dpkg -i /root/served.deb; apt-mark auto ${PACKAGE}-served; systemctl daemon-reload; touch -d '90 days ago' ${SERVED} ${WRAP} ${UNIT} ${CONF}`, 'the package with a unit');
  say('on the list of apt:', must("apt-get -s autoremove | awk '/^Remv/{print $2}'", 'the list').split('\n'), 'the unit:', root(`systemctl is-enabled ${TAG}served; systemctl is-active ${TAG}served`).out.trim().split('\n'));
  await ready(); let home = (await ask('GET', '/admin/care/home', { ms: 120_000 })).data;
  { await sleep(1100); home = (await ask('GET', '/admin/care/home', { ms: 120_000 })).data; const i = home.items.find((x) => x.name === `${TAG}laid`); if (!i?.can) broken('it can not go into the trash', i);
    root(`find ${LAID} -type f -exec touch -d '90 days ago' {} +`); const { kind, ids, ...more } = body('trash', [i.key], null, home), r = await press(kind, ids, more), e = await follow(r.data?.job?.id); if (e.end !== 'done') broken('it did not go into the trash', [r.status, e.last]); }
  const all = Object.fromEntries(Object.entries(JUDGED).map(([k, at]) => [k, at()])), list = Object.values(all).flat().map((p) => `'${p}'`).join(' ');
  const old = () => { root(`find ${list} -type f -exec touch -d '90 days ago' {} + 2>/dev/null`); for (const at of Object.values(all)) if (lately(at).length) broken('the times were not set back', lately(at).slice(0, 4)); }, lately = (at) => root(`find ${at.map((p) => `'${p}'`).join(' ')} -type f -printf '%A@ %p\\n' 2>/dev/null | awk -v t=$(($(date +%s) - ${LONG})) '$1 > t {print $2}'`).out.trim().split('\n').filter(Boolean);
  for (const [k, at] of Object.entries(all)) say(k, at.length, 'places,', must(`find ${at.map((p) => `'${p}'`).join(' ')} -type f 2>/dev/null | wc -l`, 'the files'), 'files');
  const quiet = (step) => { for (const [k, at] of Object.entries(all)) { const read = lately(at), wrong = read.filter((p) => !(['home', 'trash'].includes(k) && ON_PURPOSE.test(p))); say(step, k, 'read:', read.length, read.slice(0, 4)); if (k === NAMED) continue; check(wrong.length === 0, `${step}: no file of ${k} was read by it`, wrong.slice(0, 6)); } };
  old(); await sleep(8000); quiet('nothing at all, for eight seconds');
  for (const word of ['state', 'advice', 'home', 'state busy', 'state quick']) { old(); const r = user(`cd ~/sid-be && bash scripts/care.sh ${word}`, { ms: 300_000 }); if (r.code !== 0) broken(`care.sh ${word}`, r.all.slice(-500)); quiet(`care.sh ${word}`); }
  // And as the page does it: the server starts, looks at all of it and is asked for the home folder, and again.
  root(`dpkg --purge ${PACKAGE}-served`); if (there(SERVED)) broken('the package with a unit is still there');
  old(); const d = await fresh(), h = (await ask('GET', '/admin/care/home', { ms: 120_000 })).data; quiet('the page'); await button(['join-uploads'], d); const d2 = await looked(Date.now() - 2000); quiet('the page, a second time');
  const before = Date.now() - LONG * 1000, ago = (what, a) => { say(what, a); check(a?.lastUsedAt && Date.parse(a.lastUsedAt) < before, `${what}: the page says that nobody has used it for three months`, a); };
  for (const id of ['old-packages', 'old-node', 'old-models']) ago(id, of(d2, id)?.advice); say('ollama', of(d2, 'ollama'));
  ago('the thing in the home folder', h.items.find((x) => x.name === `${TAG}things`)?.advice); say('in the trash', h.trash.find((x) => x.name === `${TAG}laid`));
  root(`rm -r ${THING} ${VERSION}`);
}

const part = process.argv[2]; if (!['each', 'several', 'ask'].includes(part)) throw new Error('each or several?');
await run([
  ['Before', async () => { await logIn(); await openCare(); makeOnce(); say(root('docker version --format "{{.Server.Version}}"; docker info --format "{{.Driver}}"; docker images -a; docker ps -a; apt-get --version | head -1').out); }],
  ...(part !== 'several' ? [['What the folder of the containers notices', folder], ['Who reads what nobody uses', reader], ...(part === 'ask' ? [] : each)] : several),
  ['At the end', async () => { const a = await ask('GET', '/admin/care/jobs'); check(a.status === 200, 'the list of the jobs answers', a.status); savedIsWhole('after all of it'); noSecrets('after all of it'); }],
]);
