// What nobody uses, really: the page looks for it, says it, and with one press all of it goes, while what lies
// beside it stays. Nothing else waits for the look, no service is restarted by it, a Docker that sleeps is not
// woken, and a job whose line broke goes on and is seen from elsewhere.

import { fileURLToPath } from 'node:url';
import { API, H, ask, check, counts, follow, job, look, noSecrets, onlyThis, picture, pids, press, ready, root, run, savedIsWhole, say, shownOf, sleep, there, unproved, user } from './stand.mjs';

const PLANT = fileURLToPath(new URL('./unused.sh', import.meta.url)), NODE = `${H}/.nvm/versions/node`, HUB = `${H}/.cache/huggingface/hub`;
const FINE = ['pip-cache', 'npm-cache', 'apt-cache', 'journal', 'old-logs', 'site-logs', 'join-uploads', 'old-snaps'];
let packages = false, docker = false, now;
const item = (id) => now.items.find((i) => i.id === id);
/** What the page shows right now. */
const shown = () => shownOf(now.items, now.advice.lookedAt ?? now.at);
/** Asks as the page does, until a look that began later than `after` has ended. */
async function looked(after = 0) {
  await ready();
  for (const until = Date.now() + 300_000; Date.now() < until; await sleep(1500)) {
    now = (await look()).data;
    if (now.advice.lookedAt && !now.advice.looking && Date.parse(now.advice.lookedAt) > after) return now;
  }
  throw new Error(`no look has ended: ${JSON.stringify(now?.advice)}`);
}
/** How long the API takes for a small question, asked again and again while `work` runs. In ms. */
async function waits(work) {
  const took = []; let on = true;
  const loop = (async () => { while (on) { const r = await ask('GET', '/health', { token: null, careKey: null, ms: 5000 }); took.push(r.status === 200 ? r.ms : 5000); await sleep(25); } })();
  await work(); on = false; await loop;
  took.sort((a, b) => a - b);
  return { asked: took.length, half: took[took.length >> 1], of99: took[Math.floor(took.length * 0.99)], longest: took.at(-1) };
}
/** Every service that runs, with the number of its process and when that began. */
const services = () => root("for s in $(systemctl list-units --type=service --state=running --plain --no-legend | awk '{print $1}'); do echo \"$s $(systemctl show -p MainPID -p ExecMainStartTimestampMonotonic --value \"$s\" | paste -sd' ')\"; done | sort").out.trim().split('\n');
/** A picture reads the files of the home folder, and then somebody has used them today. This puts back when they were last read. */
const aged = () => root(`find /usr/share/ollama/.ollama/models ${H}/.ollama ${NODE}/v18.19.0 ${HUB}/models--org--forgotten-model -type f -print0 2>/dev/null | xargs -0 -r touch -a -d "$(cat /root/long-ago)"`);
const images = () => root("docker image ls --format '{{.Repository}}' | sort").out.trim().split('\n');

await run([
  ['Things nobody uses', async () => {
    const { all, code } = root(`bash ${PLANT}`, { ms: 400_000 }); say(all.slice(-1400)); check(code === 0, 'they are there', all.slice(-600));
    packages = !all.includes('NO PACKAGES HERE'); docker = !all.includes('NO DOCKER HERE');
    if (!packages) unproved('old-packages: no packages on this machine');
    if (!docker) unproved('docker-unused: no Docker on this machine');
  }],
  ['Nobody waits for the look', async () => {
    await looked();
    // The machine has a copy of the site in /srv, whose scripts name both.
    for (const id of ['ollama', 'old-node']) check(item(id).advice?.verdict === 'look', `${id}: a script that lies about names it, so only the owner can tell`, item(id));
    check(/in \/srv names it/.test(item('ollama').advice?.why), 'and it says where');
    root('mv /srv/work /root/work'); await sleep(3000);
    const calm = await waits(() => sleep(15_000));
    let cost; const busy = await waits(() => new Promise((done) => {
      // in a process of its own, as the API starts it, so that these questions go on meanwhile
      import('node:child_process').then(({ execFile }) => execFile('sudo', ['-H', '-u', 'ubuntu', 'python3', '-c', `
import os, resource, subprocess, time
os.chdir('${H}/sid-be'); env = {'HOME': '${H}', 'PATH': '${NODE}/v22.22.2/bin:/usr/bin:/bin'}
t = time.time(); r = subprocess.run(['nice', '-n', '19', 'bash', 'scripts/care.sh', 'advice'], capture_output=True, env=env); u = resource.getrusage(resource.RUSAGE_CHILDREN)
print(r.returncode, len(r.stdout), 'bytes,', round(time.time() - t, 1), 's,', round(u.ru_utime + u.ru_stime, 1), 's of a processor, the largest process', u.ru_maxrss // 1024, 'MB')`], { timeout: 300_000 }, (err, out, words) => { cost = `${out}${words}`.trim(); done(); }));
    }));
    say('the look costs:', cost); check(/^0 /.test(cost), 'it came to its end', cost);
    say('the API answers with nothing beside it', calm, 'and beside the look', busy);
    check(busy.half <= calm.half + 15 && busy.of99 <= calm.of99 + 100, 'a small question takes as long as without it', { calm, busy });
  }],
  ['Ten ask at once', async () => {
    await job('clean', ['join-uploads']);                // after a job a new look is due
    let most = 0; const all = Promise.all(Array.from({ length: 10 }, look));
    for (let i = 0; i < 25; i += 1) { most = Math.max(most, Number(root("ps -eo ppid,args | grep -E '^ *[0-9]+ (/usr/bin/)?bash scripts/[c]are.sh advice$' | wc -l").out)); await sleep(200); }
    const answers = await all; say('most that were seen at the same time, with their own children:', most);
    check(answers.every((r) => r.status === 200), 'all ten are answered', answers.map((r) => [r.status, r.ms]));
  }],
  ['What it says', async () => {
    await looked(); say(now.items.map((i) => [i.id, i.sizeBytes, i.can, i.advice?.verdict, i.advice?.why]), now.advice);
    // Nothing has read it since it was planted, and the look itself must not either: that would count as a use.
    say('the forgotten model was read', root(`stat -c '%x, written %y' ${HUB}/models--org--forgotten-model/blobs/one`).out.trim());
    check(now.rights === 'all', 'it may do everything');
    for (const id of FINE) if (item(id).can && item(id).sizeBytes) check(item(id).advice?.verdict === 'fine', `${id}: fine`, item(id));
    for (const id of ['ollama', 'old-node', 'crash-dumps']) check(item(id).advice?.verdict === 'remove' && item(id).can, `${id}: remove`, item(id));
    if (packages) check(item('old-packages').can && item('old-packages').advice?.verdict === (/ernel/.test(item('old-packages').advice?.why) ? 'remove' : 'look'), 'old-packages: old kernels are recommended, anything else is for the owner', item('old-packages'));
    for (const id of ['old-models', ...(docker ? ['docker-unused'] : [])]) check(item(id).advice?.verdict === 'look' && item(id).can, `${id}: only the owner can tell`, item(id));
    check(/v18\.19\.0/.test(item('old-node').advice?.why) && !/v2[02]/.test(item('old-node').advice?.why), 'of Node only the version nobody names', item('old-node'));
    const home = (await ask('GET', '/admin/care/home', { ms: 120_000 })).data; say(home.items.map((i) => [i.name, i.can, i.advice.verdict, i.advice.lastUsedAt]));
    check(home.items.length > 5 && home.items.every((i) => i.advice.verdict === 'look' || (i.advice.verdict === 'keep' && !i.can)), 'nothing of the home folder is recommended');
    check(home.items.some((i) => i.can && i.advice.lastUsedAt), 'but it says when it was last used');
  }],
  ['Somebody begins to use it meanwhile', async () => {
    root("mkdir -p /etc/nginx/sites-enabled; printf 'location /ai/ { proxy_pass http://127.0.0.1:11434/; }\\n' > /etc/nginx/sites-enabled/ai");
    const before = picture(); aged();
    const r = await job('clean', ['ollama'], { wants: 'failed', on: shown() });
    check(r.code === 'NOT_DONE' && r.last.used === true, 'nothing goes, and it says that this is why', r.last);
    onlyThis('in use', before, picture(), { may: [/^\/etc\/systemd\/system\/default\.target\.wants/] });
    check(root('systemctl is-active ollama; systemctl is-enabled ollama').out.trim() === 'active\nenabled', 'its service runs as before');
    root('rm /etc/nginx/sites-enabled/ai'); aged();
  }],
  ['Somebody used it after the page has shown it', async () => {
    const read = (id) => root(`cat ${id === 'ollama' ? '/usr/share/ollama/.ollama/models/blobs/*' : id === 'old-node' ? `${NODE}/v18.19.0/bin/node` : `$(ls -d ${H}/.cache/pip/http/* | head -1)`} > /dev/null`);
    // Recommended, for the owner alone, and what can go at any time: the rule is the same.
    for (const [what, lies] of [['recommended', false], ['for the owner alone', true]]) {
      if (lies) { root(`mkdir -p ${H}/tools && printf 'ollama run x\\nnvm use 18\\n' > ${H}/tools/ask.sh && chown -R ubuntu:ubuntu ${H}/tools`); await ready(); }
      for (const id of ['ollama', 'old-node']) {
        aged(); await job('clean', ['join-uploads']); await looked(Date.now() - 1000);
        check(item(id).advice?.verdict === (lies ? 'look' : 'remove'), `${id}: ${what}`, item(id).advice);
        const on = shown(); read(id);
        const r = await job('clean', [id, 'old-logs'], { wants: 'failed', on });
        check(r.last.used === true && r.freed === 0 && /It was used after this page has shown it/.test(r.words) && !r.lines.some((l) => l.step === 'old-logs') && there('/usr/local/bin/ollama') && there(`${NODE}/v18.19.0/bin/node`), `${id}: used since, so nothing of the order goes`, r.lines);
      }
    }
    // The server remembers nothing of what it has shown, so a restart changes nothing of that.
    const on = shown(); read('ollama'); await job('restart', ['sid-be']);
    const r = await job('clean', ['ollama'], { wants: 'failed', on }); check(r.last.used === true && there('/usr/local/bin/ollama'), 'also after the server has started anew', r.last);
    root(`rm -r ${H}/tools`); aged();
  }],
  ['All that is recommended, with one press', async () => {
    const before = picture(); aged(); await job('clean', ['join-uploads']); await looked(Date.now() - 1000);      // the picture first: it reads the files of the home folder
    const { ids } = now.advice, ran = services(), site = pids(); say(now.advice);
    check(['ollama', 'old-node', 'crash-dumps'].every((id) => ids.includes(id)), 'the large ones are among them', ids);
    const gone = [/^\/usr\/local\/bin\/ollama$/, /^\/usr\/(local\/lib|share)\/ollama(\/|$)/, new RegExp(`^${H}/\\.ollama(/|$)`), /^\/etc\/systemd\/system\/(ollama\.service(\.d)?|default\.target\.wants\/ollama\.service)(\/|$)/, new RegExp(`^${NODE}/v18\\.19\\.0(/|$)`), /^\/var\/crash\/_usr_bin_made-up\.1000\.crash$/, new RegExp(`^${H}/core\\.4242$`)];
    check(gone.every((rx) => counts(before, rx)), 'there is something of every kind', gone.map((rx) => counts(before, rx)));
    const r = await job('clean', ids, { cut: 2, on: shown() }), after = picture();
    const may = [/^\/var\/(cache|log|crash)(\/|$)/, /^\/var\/lib\/(dpkg|apt|snapd|needrestart|ucf|combine)(\/|$)/, /^\/var\/snap(\/|$)/, /^\/var\/mail\/ollama$/, /^\/etc\/(passwd|shadow|group|gshadow|subuid|subgid)-?$/, /^\/etc\/(\.pwd\.lock|ld\.so\.cache)$/, /^\/etc\/systemd\/system\//, new RegExp(`^${H}/(\\.cache/pip|\\.npm|\\.nvm/\\.cache)(/|$)`), new RegExp(`^${H}/sid-be/data/combine-uploads/`)];
    if (ids.includes('old-packages')) may.push(/^\/(usr|boot|lib|etc\/(kernel|modprobe\.d|initramfs-tools|alternatives))\//);      // what apt takes away is looked at below
    const { left } = onlyThis('all at once', before, after, { goes: gone, may }); check(!left.length, 'all of it is gone', left.slice(0, 9));
    for (const keep of [`${NODE}/v20.11.1/bin/node`, `${NODE}/v22.22.2/bin/node`, `${H}/core`, `${H}/precious/inside/keep.bin`, `${HUB}/models--org--forgotten-model/blobs/one`]) check(there(keep), `${keep} stays`);
    for (const where of ['/home', '/usr/share']) check(!root(`find ${where} -xdev -name '*ollama*' -not -path '*/sid-be/*' | head`).out.trim(), `nothing called ollama is left in ${where}`);
    const still = new Set(services()), restarted = ran.filter((l) => !still.has(l) && !/^(ollama|snap|apt|packagekit|polkit|man-db|dpkg)/.test(l));
    check(!restarted.length, 'no service was restarted by it', { restarted, now: [...still].filter((l) => !ran.includes(l)) }); check(JSON.stringify(site) === JSON.stringify(pids()), 'nor one of the site');
    check(r.freed > 60e6, 'it says what got free', r.last);
    await looked(); check(!now.advice.ids.some((id) => ['ollama', 'old-node', 'crash-dumps'].includes(id)), 'and none of it is recommended again', now.advice);
  }],
  ['Packages', async () => {
    if (!packages) return;
    const ran = services(), site = pids(), kernel = `/boot/vmlinuz-${root('uname -r').out.trim()}`, had = there(kernel);
    for (let i = 0; i < 3 && there('/usr/bin/cmatrix'); i += 1) { await looked(); say(item('old-packages')); await job('clean', ['old-packages'], { on: shown() }); }      // kernels go first, and by themselves
    say('packages that went:', root("awk '$3 == \"remove\" { print $4 }' /var/log/dpkg.log | sort -u | tr '\\n' ' '").out);
    check(!there('/usr/bin/cmatrix') && there('/usr/games/cowsay'), 'the one nobody needs went, the one cron calls stays'); check(there(kernel) === had, 'the kernel that runs stays');
    check(root('dpkg --audit').out.trim() === '' && root('apt-get check').code === 0, 'the package system is whole');
    const still = new Set(services()), restarted = ran.filter((l) => !still.has(l) && !/^(snap|apt|packagekit|polkit|man-db|dpkg)/.test(l));
    check(!restarted.length, 'no service was restarted by it', { restarted, now: [...still].filter((l) => !ran.includes(l)) }); check(JSON.stringify(site) === JSON.stringify(pids()), 'nor one of the site');
    check(!/Restarting services/.test(root('tail -n 60 /var/log/apt/term.log').out), 'needrestart did nothing after it', root('tail -n 20 /var/log/apt/term.log').out);
    // What the machine brought along: programs that run depend on some of it.
    const runs = services(); root('xargs -r apt-mark auto < /root/of-the-machine');
    await job('clean', ['join-uploads']); await looked(Date.now()); say('what the machine no longer needs', item('old-packages'));
    const r = item('old-packages').can ? await job('clean', ['old-packages']) : null, now2 = new Set(services()); if (r) say(r.words.slice(-600));
    check(root('dpkg --audit').out.trim() === '' && root('apt-get check').code === 0, 'the package system is whole after that too');
    const lost = runs.filter((l) => !now2.has(l) && !/^(snap|apt|packagekit|polkit|man-db|dpkg)/.test(l)); check(!lost.length, 'every service that ran runs on, with the same process', lost);
  }],
  ['What only the owner can tell', async () => {
    aged(); await job('clean', ['join-uploads']); await looked(Date.now() - 1000); await job('clean', ['old-models'], { on: shown() });
    check(!there(`${HUB}/models--org--forgotten-model`) && there(`${HUB}/models--org--read-today/blobs/one`), 'the forgotten model went, the one that was read stays');
    if (!docker) return;
    say(images()); await looked(Date.now() - 1000); await job('clean', ['docker-unused'], { on: shown() }); const left = images(); say(left);
    check(left.includes('busybox') && !left.includes('hello-world'), 'the image without a container went, the other one stays', left);
    check(root('docker ps -a --format "{{.Names}}"; docker run --rm -v precious:/v busybox:1.36 cat /v/keep').out.trim() === 'stopped\nsaved', 'the stopped container and the volume are as they were');
  }],
  ['A Docker that sleeps', async () => {
    if (!docker) return;
    root('systemctl stop docker.service; systemctl start docker.socket'); await sleep(1500);
    const sleeps = () => root('systemctl is-active docker.service').out.trim() !== 'active'; check(sleeps(), 'it sleeps');
    let all = { code: 75 }; for (let i = 0; all.code === 75 && i < 30; i += 1) { if (i) await sleep(2000); all = user('cd ~/sid-be && bash scripts/care.sh advice', { ms: 300_000 }); }      // 75: another look is under way
    const said = JSON.parse(all.out).items.find((i) => i.id === 'docker-unused'); say(said);
    check(said.can === false && sleeps(), 'the look does not wake it', said);
  }],
  ['The line breaks, and another device looks', async () => {
    root(`mkdir -p ${H}/.cache/pip/http && head -c 20000000 /dev/urandom > ${H}/.cache/pip/http/again; chown -R ubuntu:ubuntu ${H}/.cache/pip`); await ready();
    const password = /^PASSWORD=(.*)$/m.exec(root('cat /root/care-test').out)[1];
    const other = (await ask('POST', '/auth/vault-login', { body: { password }, token: null, careKey: null })).data.token;
    const { data } = await press('clean', ['journal', 'old-logs', 'pip-cache']), { id } = data.job;      // whoever pressed is gone now
    const list = await ask('GET', '/admin/care/jobs', { token: other, careKey: null }); check(list.data?.jobs?.some((j) => j.id === id), 'the other one sees the job', list.text.slice(0, 300));
    const res = await fetch(`${API}/admin/care/jobs/${id}/events?after=0`, { headers: { Authorization: `Bearer ${other}`, Connection: 'close' }, signal: AbortSignal.timeout(120_000) }), text = await res.text();
    check(/"end":"(done|failed)"/.test(text) && /pip-cache/.test(text), 'with every line and its end', text.slice(-400));
    check(!there(`${H}/.cache/pip/http/again`), 'and it was done'); check((await follow(id)).end !== null, 'whoever pressed sees the same afterwards');
  }],
  ['At the end', async () => { savedIsWhole('at the end'); noSecrets('at the end'); }],
]);
