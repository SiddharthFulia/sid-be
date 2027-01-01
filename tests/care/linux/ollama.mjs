// Removing Ollama: a service, its user, its files and its unit go, as root. So first everything in which it
// must not happen: somebody is connected to it, its models lie on a mounted folder, its service can't be
// stopped. Then with a user whose home is said to be the home folder of the site. Then as it is.

import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { H, blind, check, job, look, noSecrets, onlyThis, picture, ready, root, run, savedIsWhole, say, sleep, there } from './stand.mjs';

const PLANT = fileURLToPath(new URL('./ollama.sh', import.meta.url));
const FILES = ['/usr/local/bin/ollama', '/usr/local/lib/ollama/cuda/lib.so', '/usr/share/ollama/.ollama/models/blobs/sha256-made-up', `${H}/.ollama/id_ed25519`, '/etc/systemd/system/ollama.service', '/etc/systemd/system/ollama.service.d/override.conf'];
const GOES = [/^\/usr\/local\/bin\/ollama$/, /^\/usr\/local\/lib\/ollama(\/|$)/, /^\/usr\/share\/ollama(\/|$)/, new RegExp(`^${H}/\\.ollama(/|$)`), /^\/etc\/systemd\/system\/(ollama\.service(\.d)?(\/|$)|default\.target\.wants\/ollama\.service$)/];
const MAY = [/^\/etc\/(passwd|shadow|group|gshadow|subuid|subgid)-?$/, /^\/etc\/\.pwd\.lock$/, /^\/etc\/systemd\/system\/default\.target\.wants$/, /^\/var\/mail\/ollama$/];
const active = () => root('systemctl is-active ollama').out.trim();
const item = async () => (await look()).data.items?.find((i) => i.id === 'ollama');
const untouched = (what) => { check(FILES.every(there), `${what}: all its files are still there`, FILES.filter((f) => !there(f))); check(/^ollama:/m.test(root('getent passwd ollama').out), `${what}: its user is still there`); };

async function refuses(what) {
  const now = await item(); say(`${what}: can ${now?.can}, ${now?.why}`);
  const r = await job('clean', ['ollama'], { wants: null });
  check(r.end !== 'done', `${what}: it is not removed`, { status: r.status, end: r.end, words: r.words });
  untouched(what);
}

/** It has gone, and nothing else. */
async function removes(what, { userStays = false } = {}) {
  const others = (g) => root(`getent ${g} | grep -v '^ollama:' | sed 's/,ollama\\b//; s/:ollama,/:/; s/:ollama$/:/' | sort`).out;
  const people = others('passwd'), groups = others('group').replace(/[^\n]*\bollama\b[^\n]*\n/g, '');
  const before = picture(), r = await job('clean', ['ollama']), after = picture();
  const { left } = onlyThis(what, before, after, { goes: GOES, may: MAY });
  check(!left.length, `${what}: nothing of it is left`, left.slice(0, 9));
  check(!root(`${userStays ? '' : 'getent passwd ollama; getent group ollama;'} pgrep -u ollama; pgrep -x ollama; systemctl cat ollama 2>/dev/null`).out.trim(), `${what}: no ${userStays ? '' : 'user, no group, no '}process and no unit any more`);
  check(others('passwd') === people && others('group').replace(/[^\n]*\bollama\b[^\n]*\n/g, '') === groups, `${what}: the other users and groups are as they were`);
  check(!/ollama/.test(root('systemctl list-units --all --failed --no-pager; systemctl list-unit-files --no-pager').out), `${what}: systemd has forgotten it`);
  check(r.freed > 40e6, `${what}: says what got free`, r.last);
  check(there(`${H}/precious/inside/keep.bin`), `${what}: where a link in its folder led to is untouched`);
}

await run([
  ['Somebody is connected to it', async () => {
    await ready();
    check(active() === 'active', 'it runs');
    const caller = net.connect(11434, '127.0.0.1'); await new Promise((done) => { caller.once('connect', done); }); caller.write('GET / HTTP/1.1\r\n\r\n'); await sleep(500);
    await refuses('connected');
    check(active() === 'active', 'connected: it still runs');
    caller.destroy(); await sleep(500);
  }],
  ['Somebody talks to it in a terminal', async () => {
    root(`(setsid sudo -u ubuntu python3 -c "import socket,time; s=socket.create_connection(('127.0.0.1',11434)); time.sleep(300)" run >/dev/null 2>&1 &)`); await sleep(1200);
    await refuses('in a terminal'); check(active() === 'active', 'in a terminal: it still runs');
    root("pkill -f '[c]reate_connection'"); await sleep(500);
  }],
  ['A program runs out of its folder', async () => {
    root('cp /bin/sleep /usr/share/ollama/helper; (setsid /usr/share/ollama/helper 300 >/dev/null 2>&1 &)'); await sleep(500);
    const r = await job('clean', ['ollama'], { wants: null });
    say(`a strange program out of its folder: ${r.end ?? r.status} ${r.words}`);
    check(r.end !== 'done', 'used by another program: it is not removed', r.words); untouched('used by another program');
    root("pkill -f '[/]usr/share/ollama/helper'; rm -f /usr/share/ollama/helper");
    if (!FILES.every(there)) root(`bash ${PLANT}`);
  }],
  // Each of them leads to its folder without anybody being connected to it or having a file of it open.
  ['Something else reaches its folder', async () => {
    const M = '/usr/share/ollama/.ollama/models';
    const WAYS = {
      'a file of settings': [`printf 'MODELS=${M}\\n' > /etc/default/reads-it`, 'rm -f /etc/default/reads-it', /^\/etc\/default\/reads-it /],
      'a link in /opt': [`ln -s ${M} /opt/ai-models`, 'rm -f /opt/ai-models', /^\/opt\/ai-models /],
      'a link far down that cron names': [`mkdir -p /opt/a/b/c/d/e/f && ln -s ${M} /opt/a/b/c/d/e/f/deep && echo '5 3 1 * * root du -s /opt/a/b/c/d/e/f/deep' > /etc/cron.d/reads-it`, 'rm -rf /opt/a /etc/cron.d/reads-it', /^\/opt\/a\/b\/c\/d\/e\/f\/deep /],
      'a disk made of one of its files': ['head -c 1000000 /dev/zero > /usr/share/ollama/disk.img && losetup -f /usr/share/ollama/disk.img', 'losetup -j /usr/share/ollama/disk.img | cut -d: -f1 | xargs -r losetup -d; rm -f /usr/share/ollama/disk.img', /mounted as a disk/],
      'a second mount': [`mkdir -p /mnt/models && mount --bind ${M} /mnt/models`, 'umount /mnt/models; rmdir /mnt/models', /second place/],
      'a file in the home folder': [`printf 'environment:\\n  LLM: http://localhost:11434\\n' > ${H}/precious/compose.yml`, `rm -f ${H}/precious/compose.yml`, /\.yml names it/],
    };
    for (const [what, [plant, away, why]] of Object.entries(WAYS)) {
      const r = root(plant); check(r.code === 0, `${what}: is there`, r.all);
      try { const i = await item(); check(i?.can === false && why.test(i.why), `${what}: the page says where`, i); await refuses(what); check(active() === 'active', `${what}: it still runs`); } finally { root(away); }
      if (!FILES.every(there)) root(`bash ${PLANT}`);
    }
    const i = await item(); check(i?.can === true, 'without them it can go again', i);
  }],
  ['Nobody can say who uses it', async () => {
    root('cp /bin/sleep /usr/share/ollama/helper; (setsid /usr/share/ollama/helper 300 >/dev/null 2>&1 &)'); await sleep(500);
    await blind(async (how) => { await refuses(how); if (active() !== 'active') { check(false, `${how}: it still runs`); root('systemctl start ollama'); } if (!FILES.every(there)) root(`bash ${PLANT}`); });
    root("pkill -f '[/]usr/share/ollama/helper'; rm -f /usr/share/ollama/helper");
  }],
  ['Its models lie on a mounted folder', async () => {
    root(`mkdir -p /usr/share/ollama/.ollama/models/other && mount --bind ${H}/precious /usr/share/ollama/.ollama/models/other`);
    await refuses('mounted');
    check(there(`${H}/precious/inside/keep.bin`), 'mounted: what is mounted there is untouched');
    root('umount /usr/share/ollama/.ollama/models/other && rmdir /usr/share/ollama/.ollama/models/other');
    if (active() !== 'active') { say('it does not run any more after a refusal'); root('systemctl start ollama'); }
    if (!FILES.every(there)) root(`bash ${PLANT}`);
  }],
  ['Its service can not be stopped', async () => {
    root('printf "[Unit]\\nRefuseManualStop=yes\\n" > /etc/systemd/system/ollama.service.d/stay.conf; systemctl daemon-reload');
    let r;
    try { r = await job('clean', ['ollama'], { wants: null }); } finally { root('rm -f /etc/systemd/system/ollama.service.d/stay.conf; systemctl daemon-reload'); }
    check(r.end !== 'done', 'not stopped: it says that it failed', r.words); untouched('not stopped');
    if (!FILES.every(there)) root(`bash ${PLANT}`);
  }],
  ['Its user has the home folder of the site', async () => {
    const r = root(`bash ${PLANT} ${H}`); check(root('getent passwd ollama').out.includes(`:${H}:`), 'the user is set up so', r.all.slice(-500));
    await removes('with a strange home', { userStays: true });
  }],
  ['As its installer leaves it', async () => {
    const r = root(`bash ${PLANT}`); check(active() === 'active', 'it runs again', r.all.slice(-500));
    await removes('as it is');
    const now = await item(); say(now); check(!now || now.can === false || now.sizeBytes === 0 || now.sizeBytes === null, 'the page no longer offers it, or as empty', now);
    const again = await job('clean', ['ollama'], { wants: null }); check(again.end !== 'failed' || /not|nothing|no /i.test(again.words), 'a second time: a calm answer', again.words);
  }],
  ['At the end', async () => { savedIsWhole('after Ollama'); noSecrets('after Ollama'); }],
]);
