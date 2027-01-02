// Who uses a thing although no link of a process says so by its name: a container that has it hung in, a
// service, a web server or a line of cron that comes back for it. And the trash, which is emptied only of
// what nobody uses any more.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { KB, MB, box } from './box.mjs';
import { furnish } from './furnished.mjs';

const home = (b) => { const { out, err } = b.care(['home']); try { return JSON.parse(out); } catch { throw new Error(`${out}\n${err}`); } };
const at = (list, name) => list.find((i) => i.name === name);
/** A process in a container: the disk of the server is 8:1, and the links show what the container calls things. */
const container = (b, pid, mounts, { open } = {}) => {
  b.process(pid, ['node', '/app/index.js']);
  if (open) b.link(`/proc/${pid}/fd/3`, open);
  b.put(`/proc/${pid}/mountinfo`, `900 800 0:55 / / rw - overlay overlay rw\n${mounts.map(([disk, from, to], i) => `${901 + i} 900 ${disk} ${from} ${to} rw - ext4 /dev/sda1 rw\n`).join('')}`);
};
const own = (b, more = '') => b.put('/proc/self/mountinfo', `22 1 8:1 / / rw - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n${more}`);

test('home folder: what a container has hung in stays, by the name it has here', () => {
  const b = box();
  b.pm2();
  own(b);
  for (const n of ['whole', 'part', 'with space', 'through home', 'other disk', 'free', 'nobody']) b.put(`${b.home}/${n}/x`, 'x');
  container(b, 80, [['8:1', '/home/ubuntu/whole', '/data']]);
  container(b, 81, [['8:1', '/home/ubuntu/part/deep', '/deep'], ['8:1', '/home/ubuntu/with\\040space', '/s'], ['8:9', '/home/ubuntu/other\\040disk', '/o']]);
  container(b, 82, [['8:1', '/home', '/mnt']], { open: '/mnt/ubuntu/through home/x' });
  // a service that is shut off sees the same folders under the same names, and uses none of them
  container(b, 83, [['8:1', '/', '/'], ['8:1', '/home', '/home'], ['8:1', '/home/ubuntu', '/home/ubuntu']]);
  const why = Object.fromEntries(home(b).items.map((i) => [i.name, i.why]));
  assert.deepEqual(why, {
    whole: 'A container has it hung in.', part: 'A container has it hung in.', 'with space': 'A container has it hung in.', 'through home': 'A container uses it right now.',
    'other disk': null, free: null, nobody: null,
  });
});

test('home folder: a container that is stopped has written down what it takes', () => {
  const b = box();
  b.pm2();
  for (const n of ['n8n', 'n8n-old']) b.put(`${b.home}/${n}/x`, 'x');
  b.put('/var/lib/docker/containers/0a1b/hostconfig.json', `{"Binds":["${b.home}/n8n:/home/node/.n8n"]}`);
  const { items } = home(b);
  assert.deepEqual([at(items, 'n8n').can, at(items, 'n8n-old').can], [false, true]);
});

/** A stopped container as Docker writes it down, on a server where grep can read nothing of what the kernel shows. */
const stopped = (b, folder) => {
  const id = '/var/lib/docker/containers/0a1b';
  b.put(`${id}/config.v2.json`, `{"State":{"Running":false,"Pid":0},"ID":"0a1b","Path":"docker-entrypoint.sh","Args":["node"],"Config":{"Env":["PATH=/usr/local/bin:/usr/bin"],"WorkingDir":"/home/node"},"HostnamePath":"${id}/hostname","LogPath":"${id}/0a1b-json.log","MountPoints":{"/home/node/.n8n":{"Source":"${folder}","Destination":"/home/node/.n8n","RW":true,"Type":"bind"}}}`);
  b.put(`${id}/hostconfig.json`, `{"Binds":["${folder}:/home/node/.n8n"],"NetworkMode":"bridge","RestartPolicy":{"Name":"no","MaximumRetryCount":0},"MaskedPaths":["/proc/asound","/proc/acpi","/proc/interrupts","/proc/kcore","/proc/keys","/proc/latency_stats","/proc/timer_list","/proc/timer_stats","/proc/sched_debug","/proc/scsi","/sys/firmware","/sys/devices/virtual/powercap"],"ReadonlyPaths":["/proc/bus","/proc/fs","/proc/irq","/proc/sys","/proc/sysrq-trigger"]}`);
  b.put(`${id}/hostname`, '0a1b\n'); b.put(`${id}/resolv.conf`, 'nameserver 127.0.0.53\n'); b.put(`${id}/0a1b-json.log`, '{"log":"hello"}\n');
  for (const f of ['/proc/interrupts', '/proc/kcore', '/proc/keys', '/proc/sysrq-trigger', '/sys/firmware/acpi/tables']) b.put(f, 'x\n');
  b.put('/bin/grep', `#!/usr/bin/env bash\nrc=0; /usr/bin/grep "$@" || rc=$?\nfor a in "$@"; do if [[ $a == "${b.R}"/@(proc|sys|*/netns)/* ]]; then echo "grep: $a: Input/output error" >&2; rc=2; fi; done\nexit "$rc"\n`, { mode: 0o755 });
};
test('home folder and its trash: a stopped container with all its files holds its own folder and not the one beside it', async () => {
  const b = box();
  b.pm2();
  own(b);
  for (const n of ['n8n', 'nobody']) b.put(`${b.home}/${n}/x`, 'x');
  stopped(b, `${b.home}/n8n`);
  const { items } = home(b);
  // both of Docker's files name it, and which one comes first is up to the disk
  assert.match(at(items, 'n8n').why, /^\/var\/lib\/docker\/containers\/0a1b\/(config\.v2|hostconfig)\.json names it\.$/);
  assert.deepEqual([at(items, 'n8n').can, at(items, 'nobody').why, at(items, 'nobody').can], [false, null, true]);
  assert.equal((await b.job('trash', at(items, 'nobody').key)).end, 'done');
  const job = await b.job('empty-trash');
  assert.deepEqual([job.end, home(b).trash], ['done', []], JSON.stringify(job.lines));
});
test('a container that runs has nothing to do with Ollama and a folder of somebody else', () => {
  const b = furnish(), id = '/var/lib/docker/containers/0a1b', none = 'x\n'.repeat(9);
  own(b); stopped(b, `${b.home}/n8n`); container(b, 84, [['8:1', '/home/ubuntu/n8n', '/home/node/.n8n']]);
  for (const n of ['n8n', 'nobody']) b.put(`${b.home}/${n}/x`, 'x');
  // Its network is a file of the kernel, mostly in a folder of Docker. It looks empty, and nobody can read it.
  for (const [net, words] of [['/var/run/docker/netns/1f2e', none], ['/run/docker/netns/1f2e', none], ['/run/netns/1f2e', '']]) {
    b.put(net, words); b.put(`${id}/config.v2.json`, `{"State":{"Running":true,"Pid":84},"ID":"0a1b","HostnamePath":"${id}/hostname","NetworkSettings":{"SandboxID":"1f2e","SandboxKey":"${net}"}}`);
    const { items } = home(b), item = b.item('ollama');
    assert.deepEqual([item.can, item.why, at(items, 'nobody').can, at(items, 'nobody').why, at(items, 'n8n').can], [true, null, true, null, false], net);
  }
});
test('Ollama goes: a stopped container beside it has nothing to do with it', () => {
  const b = furnish();
  own(b);
  stopped(b, `${b.home}/n8n`);
  const item = b.item('ollama');
  assert.deepEqual([item.can, item.why], [true, null]);
});

test('home folder on a disk of its own: its names begin further down there', () => {
  const b = box();
  b.pm2();
  own(b, `30 22 8:16 /people ${b.R}/home rw - ext4 y rw\n`);
  for (const n of ['held', 'free']) b.put(`${b.home}/${n}/x`, 'x');
  container(b, 80, [['8:16', '/people/ubuntu/held', '/data'], ['8:1', '/home/ubuntu/free', '/wrong']]);
  const { items } = home(b);
  assert.deepEqual([at(items, 'held').why, at(items, 'free').why], ['A container has it hung in.', null]);
});

test('the trash: what somebody uses stays, the rest goes, and the job says so without a name', async () => {
  const b = box();
  b.pm2();
  own(b);
  for (const n of ['open film', 'my plan', 'boxed', 'nobody', '-rf', 'two\nlines']) b.sh('mkdir -- "$R/home/ubuntu/$N"; head -c 300000 /dev/zero >"$R/home/ubuntu/$N/x"', { N: n });
  for (const i of home(b).items) assert.equal((await b.job('trash', i.key)).end, 'done', i.name);      // eslint-disable-line no-await-in-loop
  const lies = (n) => b.sh('cd "$R/home/ubuntu/.care-trash" && for i in *-"$N"; do printf %s "$i"; done', { N: n });
  b.put('/usr/bin/vlc', '');
  b.process(90, ['/usr/bin/vlc', 'x'], { open: [`/home/ubuntu/.care-trash/${lies('open film')}/x`] });
  b.process(91, [`${b.home}/my-plan/my-plan`], { open: [`/home/ubuntu/.care-trash/${lies('my plan')}/x`] });
  container(b, 80, [['8:1', `/home/ubuntu/.care-trash/${lies('boxed')}`, '/data']]);
  const why = Object.fromEntries(home(b).trash.map((t) => [t.name, t.why]));
  assert.deepEqual(why, { 'open film': 'vlc uses it right now.', 'my plan': 'my-plan uses it right now.', boxed: 'A container has it hung in.', nobody: null, '-rf': null, 'two\nlines': null });
  const job = await b.job('empty-trash');
  assert.deepEqual([job.end, job.code], ['failed', 'NOT_ALL']);
  assert.match(job.say, /^3 things stay, because they are in use\. .* got free\.$/);
  assert.ok(job.freedBytes >= 900_000);
  assert.deepEqual(job.lines.filter((l) => l.ok === false).map((l) => l.say).sort(), ['One thing stays: A container has it hung in.', 'One thing stays: A program uses it right now.', 'One thing stays: vlc uses it right now.']);
  assert.ok(!/film|plan|boxed|nobody/.test(JSON.stringify(job.lines)));
  assert.deepEqual(home(b).trash.map((t) => t.name).sort(), ['boxed', 'my plan', 'open film']);
  assert.ok(b.there(`${b.home}/.care-trash/${lies('open film')}/x`) && b.there(`${b.home}/.care-trash/${lies('boxed')}/x`));

  const again = await b.job('empty-trash');
  assert.deepEqual([again.end, again.code, again.freedBytes, again.say], ['failed', 'NOT_DONE', 0, '3 things stay, because they are in use. Nothing was deleted.']);
  for (const pid of [80, 90, 91]) b.gone(pid);
  assert.equal((await b.job('empty-trash')).end, 'done');
  assert.deepEqual(home(b).trash, []);
});

test('the trash: when nobody can say who uses it, nothing goes', async () => {
  const b = box();
  b.pm2();
  b.put(`${b.home}/one/x`, MB);
  await b.job('trash', home(b).items[0].key);
  b.tool('sudo', '[[ $1 == -n ]] && shift\nif [[ "$*" == *find*-lname* ]]; then exit 124; fi\nexec "$@"');
  const before = b.all(), job = await b.job('empty-trash');
  assert.deepEqual([job.end, job.code], ['failed', 'REFUSED']);
  assert.match(job.say, /could not be looked at/);
  assert.match(home(b).trash[0].why, /could not be looked at/);
  assert.deepEqual(b.all(), before);
});

// Nobody is connected to it or has it open under its own name, and it is in use all the same. Putting away can be
// undone, emptying can't, and both ask the same question.
const second = (b, p) => own(b, `24 22 8:1 ${p} /mnt/thing rw - ext4 x rw\n`);
const unit = (b, text) => b.put('/etc/systemd/system/reads-it.service', `[Service]\n${text}\n`);
const QUIET = {
  'a file in it is mounted as a disk': [(b, p) => b.put('/sys/block/loop3/loop/backing_file', `${p}/disk.img\n`), 'Something in it is mounted as a disk.'],
  'it is mounted at a second place': [(b, p) => second(b, p), 'It is mounted at a second place too.'],
  'what lies above it is mounted at a second place, and a program has a file open there': [(b, p) => { second(b, p.slice(0, p.lastIndexOf('/'))); b.put('/usr/bin/python3', ''); b.process(70, ['python3', '/opt/x.py'], { open: [`/mnt/thing${p.slice(p.lastIndexOf('/'))}/disk.img`] }); }, 'python3 uses it right now.'],
  'a file of settings names it': [(b, p) => { b.put('/etc/default/reads-it', `DATA=${p}\n`); unit(b, 'EnvironmentFile=/etc/default/reads-it\nExecStart=/bin/sleep infinity'); }, '/etc/default/reads-it names it.'],
  'a service names it in settings that may be missing': [(b, p) => { b.put('/opt/reads-it.conf', `DATA=${p}\n`); unit(b, 'EnvironmentFile=-/opt/reads-it.conf\nExecStart=/bin/sleep infinity'); }, '/opt/reads-it.conf names it.'],
  'a service names it in one of many files of settings': [(b, p) => { b.put('/opt/reads-it.d/2.conf', `DATA=${p}\n`); unit(b, 'EnvironmentFile=-/opt/reads-it.d/*.conf\nExecStart=/bin/sleep infinity'); }, '/opt/reads-it.d/2.conf names it.'],
  'a link leads to it, and a service names the link': [(b, p) => { b.link('/opt/data', b.R + p); unit(b, 'ExecStart=/usr/bin/serve /opt/data'); }, '/opt/data is a link that leads to it.'],
  'a link further down than anybody searches': [(b, p) => { b.link('/opt/1/2/3/4/5/6/data', b.R + p); unit(b, 'ExecStart=/usr/bin/serve /opt/1/2/3/4/5/6/data'); }, '/etc/systemd/system/reads-it.service names it.'],
  'a pattern behind such a link': [(b, p) => { b.link('/opt/1/2/3/4/5/6/data', b.R + p); b.put('/etc/cron.d/x', '5 3 1 * * root rm -f /opt/1/2/3/4/5/6/data/*.old\n'); }, '/etc/cron.d/x names it.'],
};
// By a short name only what is in the home folder itself can be called.
const SET = 'The settings of the server name it, so something may need it.';
const SHORT = {
  'cron calls it from the home folder': [(b) => b.put('/etc/cron.d/x', '5 3 * * * ubuntu ./thing/run.sh\n'), SET],
  'cron goes into it first': [(b) => b.tool('crontab', "echo '5 3 * * * cd thing && ./run.sh'"), SET],
  'cron goes somewhere else first, and there is something of that name': [(b) => b.tool('crontab', "echo '5 3 * * * cd /srv/site && ./thing/run.sh >>/var/log/x 2>&1'"), null],
  'cron goes somewhere else and comes back': [(b) => b.tool('crontab', "echo '5 3 * * * (cd /srv/site && ./run.sh) && bash thing/run.sh'"), SET],
  'cron goes somewhere else and then home': [(b) => b.tool('crontab', "echo '@daily cd /srv/site; cd ~ && ./thing/run.sh'"), SET],
  'cron writes into it': [(b) => b.tool('crontab', "echo '5 3 * * * date >thing/when 2>&1'"), SET],
  'cron gives it to a program behind another one': [(b) => b.put('/etc/cron.d/x', '5 3 * * * ubuntu A=1 nice -n 19 timeout 5m bash thing/run.sh\n'), SET],
  'a program cron calls has the same name': [(b) => b.put('/etc/cron.d/x', '5 3 * * * ubuntu sleep 5; /usr/bin/env thing --all\n'), null],
  'somebody stood in it before he started PM2': [(b) => b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'sid-be', pm_cwd: b.app, env: { OLDPWD: `${b.home}/thing`, PWD: b.app } }], null, 2)), null],
  'PM2 starts a program in it': [(b) => b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'sid-be', pm_cwd: b.app, env: { PWD: `${b.home}/thing`, OLDPWD: b.app } }])), 'A program of PM2 names it.'],
  'a service stands in the home folder and calls it': [(b) => unit(b, `WorkingDirectory=${b.home}\nExecStart=/bin/bash thing/run.sh`), SET],
  'a service stands somewhere else and calls something of that name': [(b) => unit(b, 'WorkingDirectory=/opt\nExecStart=/bin/bash thing/run.sh'), null],
  'a line of cron for root, which begins somewhere else, has the same word': [(b) => b.put('/etc/cron.d/x', '5 3 * * * root echo thing\n'), null],
  'a script of the system that runs each day has the same word': [(b) => b.put('/etc/cron.daily/x', '#!/bin/sh\nfor thing in one two; do echo "$thing"; done\n'), null],
  'a line of cron that is switched off': [(b) => b.put('/etc/cron.d/x', '# 5 3 * * * ubuntu ./thing/run.sh\n'), null],
  'a link among the programs of the system': [(b) => b.link('/usr/bin/a-thing', `${b.home}/thing/run.sh`), '/usr/bin/a-thing is a link that leads to it.'],
};
for (const [name, [plant, why]] of Object.entries(SHORT)) test(`home folder, by a short name: ${name}`, () => {
  const b = box();
  b.pm2(); own(b);
  for (const n of ['thing', 'nobody']) b.put(`${b.home}/${n}/run.sh`, '#!/bin/sh\n');
  plant(b);
  const { items } = home(b);
  assert.deepEqual(['thing', 'nobody'].map((n) => at(items, n).why), [why, null]);
});
for (const [name, [plant, why]] of Object.entries(QUIET)) {
  test(`home folder: ${name}`, async () => {
    const b = box();
    b.pm2(); own(b);
    for (const n of ['my plan', 'thing', 'nobody']) b.put(`${b.home}/${n}/disk.img`, KB);
    // what a thing says about itself doesn't hold it
    b.link(`${b.home}/nobody/now`, `${b.home}/nobody/disk.img`); b.put(`${b.home}/nobody/settings.json`, `{"at":"${b.home}/nobody/disk.img"}`);
    plant(b, '/home/ubuntu/thing');
    const { items } = home(b);
    assert.deepEqual(['thing', 'my plan', 'nobody'].map((n) => at(items, n).why), [why, null, null]);
    assert.equal((await b.job('trash', at(items, 'thing').key)).code, 'REFUSED');
    assert.ok(b.there(`${b.home}/thing/disk.img`));
  });
  test(`the trash: ${name}, and only that stays`, async () => {
    const b = box(), T = '/home/ubuntu/.care-trash/20270101T000000000Z-';
    b.pm2(); own(b);
    for (const n of ['thing', 'nobody']) b.put(`${T}${n}/disk.img`, KB);
    plant(b, `${T}thing`);
    const job = await b.job('empty-trash');
    assert.deepEqual([b.there(`${T}thing/disk.img`), b.there(`${T}nobody`), job.end, job.code], [true, false, 'failed', 'NOT_ALL']);
    assert.ok(job.lines.some((l) => l.say === `One thing stays: ${why}`), JSON.stringify(job.lines));
  });
}
test('the trash: before each thing it is asked who has it open, and only once what the settings say', async () => {
  const b = box();
  b.pm2(); own(b);
  const lists = [];
  for (const many of [2, 5]) {
    for (let i = 0; i < many; i += 1) b.put(`${b.home}/thing-${i}/x`, 'x');
    for (const i of home(b).items) assert.equal((await b.job('trash', i.key)).end, 'done');      // eslint-disable-line no-await-in-loop
    const before = b.calls().length;
    assert.equal((await b.job('empty-trash')).end, 'done');      // eslint-disable-line no-await-in-loop
    lists.push(b.calls().slice(before).filter((c) => c.startsWith('pm2 jlist')).length);
  }
  assert.ok(lists[0] > 0);
  assert.equal(lists[1], lists[0]);
});
test('the trash: somebody begins to use a thing while the one before it is deleted', async () => {
  const b = box(), T = '/home/ubuntu/.care-trash/20270101T000000000Z-';
  b.pm2(); own(b);
  for (const n of ['a', 'b']) b.put(`${T}${n}/x`, KB);
  // the one that goes first takes the other one with it into use
  b.tool('rm', `if [[ "$*" == *care-trash* ]]; then for i in a b; do if [[ "$*" != *Z-$i* ]]; then mkdir -p "${b.R}/sys/block/loop1/loop"; echo "${T}$i/x" >"${b.R}/sys/block/loop1/loop/backing_file"; fi; done; fi\nexec /usr/bin/rm "$@"`);
  const job = await b.job('empty-trash');
  assert.deepEqual([['a', 'b'].filter((n) => b.there(`${T}${n}/x`)).length, job.code], [1, 'NOT_ALL']);
});

const MODELS = '/usr/share/ollama/.ollama/models';
/** Its models can be reached at a second place, without a container. */
const twice = (b) => b.put('/proc/self/mountinfo', `22 1 8:1 / / rw - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n24 22 8:1 ${MODELS} /mnt/models rw - ext4 x rw\n`);
const NEEDS = {
  'another service needs it': [(b) => b.put('/etc/systemd/system/webui.service', '[Unit]\nRequires=ollama.service\nAfter=ollama.service\n[Service]\nExecStart=/opt/webui/run\n'), 'webui needs it, so it stays.'],
  'a drop-in of a service names its port': [(b) => b.put('/etc/systemd/system/webui.service.d/more.conf', '[Service]\nEnvironment=LLM=http://localhost:11434/v1\n'), 'webui needs it, so it stays.'],
  'a service of the user': [(b) => b.put(`${b.home}/.config/systemd/user/secret-plan.service`, '[Unit]\nWants=ollama.service\n'), 'A service of the user needs it, so it stays.'],
  'nginx hands a path on to its port': [(b) => b.put('/etc/nginx/sites-enabled/ai', 'server {\n  location /ai/ { proxy_pass http://127.0.0.1:11434/; }\n}\n'), 'nginx hands requests on to it, so it stays.'],
  'a line of cron runs it': [(b) => b.put('/etc/cron.d/nightly', '5 3 * * * ubuntu /usr/local/bin/ollama run llama3 x\n'), 'A line of cron needs it, so it stays.'],
  'cron of another user': [(b) => b.put('/var/spool/cron/crontabs/other', '5 3 * * * ollama list\n'), 'A line of cron needs it, so it stays.'],
  'a script that cron starts': [(b) => { b.put('/etc/cron.d/nightly', `5 3 * * * ubuntu cd ${b.home}/bin && ./night.sh >/dev/null\n`); b.put(`${b.home}/bin/night.sh`, '#!/bin/sh\ncurl -s localhost:11434/api/generate\n'); }, 'A line of cron starts a script that names it, so it stays.'],
  'a script a service starts': [(b) => { b.put('/etc/systemd/system/sum.service', '[Service]\nWorkingDirectory=/opt/my sum\nWorkingDirectory=/opt/sum\nExecStart=/usr/bin/python3 sum.py\n'); b.put('/opt/sum/sum.py', 'import ollama\n'); }, 'sum starts a script that names it, so it stays.'],
  'a container has its models hung in': [(b) => { own(b); container(b, 80, [['8:1', '/usr/share/ollama/.ollama/models', '/models']]); }, 'A container has its files hung in, so it stays.'],
  'a stopped container names it': [(b) => b.put('/var/lib/docker/containers/0a1b/config.v2.json', '{"Config":{"Env":["OLLAMA_BASE_URL=http://host.docker.internal:11434"]}}'), 'A container needs it, so it stays.'],
  'a program got its address when it was started': [(b) => b.process(71, ['/opt/litellm/run', '--api-base', 'http://127.0.0.1:11434']), 'A program was started with its name, so it stays.'],
  'a program of PM2 has its address, and is stopped': [(b) => b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'bot', status: 'stopped', env: { LLM: 'http://localhost:11434' } }])), 'A program of PM2 names it, so it stays.'],
  'the list of PM2 can\'t be read': [(b) => b.put(`${b.home}/.pm2/dump.pm2`, '[{"name": "bo'), 'Who uses it could not be looked at, so it stays.'],
  'its port stands in a file with its settings': [(b) => {
    b.put('/etc/default/ollama', 'OLLAMA_HOST="0.0.0.0:12000"\n');
    b.put('/etc/systemd/system/ollama.service', '[Service]\nEnvironmentFile=-/etc/default/none\nEnvironmentFile=/etc/default/ollama\nExecStart=/usr/local/bin/ollama serve\n');
    b.put('/proc/net/tcp', '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode\n   1: 0100007F:C350 0100007F:2EE0 01 00000000:00000000 00:00000000 00000000  1000        0 777 1 0 100 0 0 10 0\n');
    b.process(63, ['node', '/srv/other.js'], { open: ['socket:[777]'] });
  }, 'node is connected to it right now.'],
  // Nothing that is started names it in its own lines, but something else does, or leads there.
  'a service reads a file of settings with its folder': [(b) => { b.put('/etc/default/reads-it', `MODELS=${MODELS}\n`); b.put('/etc/systemd/system/reads-it.service', '[Service]\nEnvironmentFile=/etc/default/reads-it\nExecStart=/bin/sleep infinity\n'); }, 'reads-it has settings that name it, so it stays.'],
  'a service reads a file of settings with its address': [(b) => { b.put('/etc/chat/conf.yaml', 'llm:\n  base: http://127.0.0.1:11434/v1\n'); b.put('/etc/systemd/system/chat.service', '[Service]\nExecStart=/usr/bin/chat --config /etc/chat/conf.yaml\n'); }, 'chat has settings that name it, so it stays.'],
  'settings of a program somebody installed by hand': [(b) => b.put('/usr/local/etc/chat.conf', 'url = http://127.0.0.1:11434\n'), '/usr/local/etc/chat.conf names it, so it stays.'],
  'a service names a link that leads into it': [(b) => { b.link('/opt/ai-models', b.R + MODELS); b.put('/etc/systemd/system/reads-it.service', '[Service]\nExecStart=/bin/sh -c "ls /opt/ai-models; sleep infinity"\n'); }, '/opt/ai-models leads into its folder, so it stays.'],
  'a line of cron names a link that leads into it': [(b) => { b.link('/srv/blobs', `${b.R}${MODELS}/blobs`); b.put('/etc/cron.d/x', '5 3 1 * * root tar cf /mnt/b.tar /srv/blobs/\n'); }, '/srv/blobs leads into its folder, so it stays.'],
  'a link further down than anybody searches, named by cron': [(b) => { b.link('/opt/1/2/3/4/5/6/7/deep', b.R + MODELS); b.put('/etc/cron.d/x', '5 3 1 * * root du /opt/1/2/3/4/5/6/7/deep\n'); }, '/opt/1/2/3/4/5/6/7/deep leads into its folder, so it stays.'],
  'a link in the home folder leads into it, and its name is not said': [(b) => b.link(`${b.home}/my-secret-plan`, b.R + MODELS), 'Something in the home folder leads into its folder, so it stays.'],
  'one of its files is mounted as a disk': [(b) => { b.put('/usr/share/ollama/.ollama/disk.img', 'x'); b.put('/sys/block/loop3/loop/backing_file', '/usr/share/ollama/.ollama/disk.img\n'); }, 'A file in its folder is mounted as a disk, so it stays.'],
  'its models are mounted at a second place, and a service names that': [(b) => { twice(b); b.put('/etc/systemd/system/reads-it.service', '[Service]\nExecStart=/usr/bin/serve /mnt/models\n'); }, 'Its files are mounted at a second place too, so it stays.'],
  'its models are mounted at a second place, and a program has one open there': [(b) => { twice(b); b.process(70, ['python3', '/opt/x.py'], { open: ['/mnt/models/blobs/sha256-1'] }); }, /^(python3 uses its files right now\.|Its files are mounted at a second place too, so it stays\.)$/],
  'a file of settings in the home folder': [(b) => b.put(`${b.home}/my-secret-plan/compose.yml`, 'environment:\n  - LLM=http://host:11434\n'), 'A file in the home folder that ends in .yml names it, so it stays.'],
  'the name of a line in settings of another project': [(b) => b.put(`${b.home}/my-secret-plan/.env`, 'PORT=1\nexport OLLAMA_URL=x\n'), 'A line in a file called .env in the home folder names it, so it stays.'],
  'a service is started with settings that are not read': [(b) => { b.put(`${b.home}/chat/.env`, 'LLM_URL=http://localhost:11434\n'); b.put('/etc/systemd/system/chat.service', `[Service]\nEnvironmentFile=${b.home}/chat/.env\nExecStart=/usr/bin/chat\n`); }, 'chat has settings in a file called .env, which is not read here, so it stays.'],
};
for (const [name, [plant, why]] of Object.entries(NEEDS)) test(`Ollama stays: ${name}`, async () => {
  const b = furnish();
  plant(b);
  const before = b.all(), item = b.item('ollama');
  assert.equal(item.can, false);
  if (why instanceof RegExp) assert.match(item.why, why); else assert.equal(item.why, why);
  const job = await b.job('clean', 'ollama');
  assert.equal(job.code, 'NOT_DONE');
  assert.doesNotMatch(JSON.stringify([item, job.lines]), /my-secret-plan/);
  assert.deepEqual(b.all(), before);
  assert.ok(!b.calls().some((c) => c.startsWith('systemctl stop')));
});

// systemd takes signs before a path: `-` when it may be missing or may fail, the others for how a program is started.
test('Ollama stays: whatever sign stands before the path in a service', () => {
  const b = furnish(), SCRIPT = 'chat starts a script that names it, so it stays.', DOTENV = 'chat has settings in a file called .env, which is not read here, so it stays.';
  b.put('/opt/chat/.env', 'LLM_URL=http://localhost:11434\n');
  for (const p of ['/opt/chat/conf', '/opt/chat/ask']) b.put(p, 'curl -s http://localhost:11434/\n');
  b.put('/opt/alone/other', 'true\n');      // what lies beside a script counts too
  const why = (line) => { b.put('/etc/systemd/system/chat.service', `[Service]\n${line}\nExecStart=/usr/bin/chat\n`); return b.item('ollama').why; };
  for (const sign of ['', '-', '"-']) {
    const end = sign.startsWith('"') ? '"' : '';
    assert.equal(why(`EnvironmentFile=${sign}/opt/chat/.env${end}`), DOTENV, sign);
    assert.equal(why(`EnvironmentFile=${sign}/opt/chat/conf${end}`), SCRIPT, sign);
  }
  for (const sign of ['-', '@', '+', '!', '!!', ':', '-+', '@-:']) assert.equal(why(`ExecStartPre=${sign}/opt/chat/ask now`), SCRIPT, sign);
  assert.equal(why('WorkingDirectory=-/opt/chat\nExecStartPre=/bin/sh ./ask'), SCRIPT);
  for (const line of ['-/opt/chat/con*', '"-/opt/chat/con*"  ']) assert.equal(why(`EnvironmentFile=${line}`), SCRIPT, line);
  assert.equal(why('EnvironmentFile=-/opt/chat/nothing*\nExecStartPre=-/opt/alone/other'), null);
});

for (const [what, line, why] of [
  ['the same script', 'ExecStart=/opt/bot/ask', 'starts a script that names it, so it stays.'],
  ['the same settings', 'EnvironmentFile=/opt/bot/bot.conf\nExecStart=/usr/bin/true', 'starts a script that names it, so it stays.'],
  ['the same .env', 'EnvironmentFile=/opt/bot/.env\nExecStart=/usr/bin/true', 'has settings in a file called .env, which is not read here, so it stays.'],
]) test(`Ollama stays: one of two services with ${what} is switched off`, () => {
  const b = furnish();
  for (const f of ['ask', 'bot.conf', '.env']) b.put(`/opt/bot/${f}`, 'LLM=http://127.0.0.1:11434/\n');
  for (const n of ['aa', 'zz']) b.put(`/etc/systemd/system/${n}.service`, `[Service]\n${line}\n`);
  for (const [off, on] of [['aa.*', 'zz'], ['zz.*', 'aa'], ['*', null]]) {
    b.tool('systemctl', `if [[ "$*" == *" "${off} ]]; then printf 'ActiveState=inactive\\nUnitFileState=disabled\\nWantedBy=\\nRequiredBy=\\nTriggeredBy=\\n'; else printf 'ActiveState=active\\nUnitFileState=enabled\\nWantedBy=multi-user.target\\n'; fi`);
    assert.equal(b.item('ollama').why, on && `${on} ${why}`, `off: ${off}`);
  }
});
test('Ollama stays: a service starts a script in a folder that is not one of the usual', () => {
  const b = furnish(), ask = 'curl -s http://localhost:11434/\n';
  for (const p of ['/app/ask', '/srv/chat/ask', '/data/chat/ask', '/var/lib/chat/ask', '/var/www/chat/ask', '/my.own+one/ask']) {
    b.put(p, ask); b.put('/etc/systemd/system/chat.service', `[Service]\nExecStart=${p}\n`);
    assert.equal(b.item('ollama').why, 'chat starts a script that names it, so it stays.', p);
    b.put(p, 'true\n');
  }
  assert.equal(b.item('ollama').why, null);
  // It begins in the folder itself, and says in another line what it starts there.
  for (const [at, file] of [['/app', '/app/ask'], ['"/srv"', '/srv/ask']]) {
    b.put(file, ask); b.put('/etc/systemd/system/chat.service', `[Service]\nWorkingDirectory=${at}\nExecStart=/bin/sh ./ask\n`);
    assert.equal(b.item('ollama').why, 'chat starts a script that names it, so it stays.', at);
    b.put(file, 'true\n');
  }
});

// Each of them starts a file that names a thing of its own in the home folder. `d` is the folder, `a` the file in it.
const WAYS = {
  'the program itself': (d, a) => `ExecStart=${d}/${a}`,
  'sh, and the program': (d, a) => `ExecStart=-/bin/sh ${d}/${a} now`,
  'an option of a program': (d, a) => `ExecStart=/usr/bin/python3 -m bot --config=${d}/${a}`,
  'its settings': (d, a) => `EnvironmentFile=-${d}/${a}\nExecStart=/usr/bin/python3 -m bot`,
  'begins there, and ./': (d, a) => `WorkingDirectory=${d}\nExecStart=/bin/sh ./${a}`,
  'begins there, with a slash at the end': (d, a) => `WorkingDirectory=-${d}/\nExecStart=/bin/sh ./${a}`,
  'begins there, and only the name': (d, a) => `WorkingDirectory=${d}\nExecStart=/bin/sh ${a}`,
  'begins there, and the way round': (d, a) => `WorkingDirectory=${d}\nExecStart=/bin/sh ../${d.split('/').at(-1)}/${a}`,
  'the folder comes last': (d, a) => `ExecStart=/bin/sh ./${a}\nWorkingDirectory="${d}"`,
  'sh -c, and cd': (d, a) => `ExecStart=/bin/sh -c 'cd ${d} && ./${a}'`,
  'sh -c, and cd with a semicolon': (d, a) => `ExecStart=/bin/bash -lc "cd ${d}; exec ${a}"`,
  'sh -c, and the path': (d, a) => `ExecStart=/bin/sh -c '${d}/${a}; true'`,
  'a file beside the unit says the folder': (d, a, b, u) => { b.put(`${u}.d/o.conf`, `[Service]\nWorkingDirectory=${d}\n`); return `ExecStart=/bin/sh ./${a}`; },
  'a file beside a unit of a package says the program': (d, a, b, u) => { b.put(u.replace('/etc/', '/usr/lib/'), `[Service]\nWorkingDirectory=${d}\n`); b.put(`${u}.d/o.conf`, `[Service]\nExecStart=\nExecStart=/bin/sh ./${a}\n`); },
  'a timer starts it': (d, a, b, u) => { b.put(u.replace('.service', '.timer'), '[Timer]\nOnCalendar=monthly\n'); return `Type=oneshot\nWorkingDirectory=${d}\nExecStart=./${a}`; },
  'the unit is a link': (d, a, b, u) => { b.put(real(b, `${d}/${a}.service`), `[Service]\nWorkingDirectory=${d}\nExecStart=/bin/sh ./${a}\n`); b.link(u, real(b, `${d}/${a}.service`)); },
  'the program is a link': (d, a, b) => { b.link(`/usr/local/bin/${a}`, real(b, `${d}/${a}`)); return `ExecStart=/usr/local/bin/${a}`; },
  'cron, and cd': (d, a, b) => { b.put(`/etc/cron.d/${a}`, `5 3 * * * root cd ${d} && ./${a}\n5 4 * * * root true\n`); },
  'cron, cd and only the name': (d, a, b) => { b.put(`/etc/cron.d/${a}`, `5 3 * * * root cd ${d} && sh ${a}\n`); },
};
const AT_HOME = {
  'begins in ~': (a) => `WorkingDirectory=~\nExecStart=/bin/sh ./${a}`, 'begins in %h': (a) => `WorkingDirectory=-%h\nExecStart=/bin/sh ./${a}`, 'below %h': (a) => `ExecStart=%h/${a}`,
  'sh -c, and below ~': (a) => `ExecStart=/bin/sh -c '~/${a}'`, 'sh -c, and cd ~': (a) => `ExecStart=/bin/sh -c "cd ~ && ./${a}"`, 'sh -c, and cd $HOME': (a) => `ExecStart=/bin/sh -c "cd $HOME && ./${a}"`, 'sh -c, and below ${HOME}': (a) => `ExecStart=/bin/sh -c "\${HOME}/${a}"`,
  'cron of the user': (a, b) => { b.put('/var/spool/cron/crontabs/ubuntu', `5 3 * * * ./${a}\n`); },
};
const real = (b, p) => (p.startsWith('/home/ubuntu') ? p.replace('/home/ubuntu', b.home) : `${b.R}${p}`);
for (const d of ['/app', '/srv', '/opt/chat', '/data', '/var/lib/chat', '/home/ubuntu/chat', '/home/ubuntu']) test(`every way a unit or cron starts something in ${d.replace('/home/ubuntu', 'the home folder')} is followed`, () => {
  const b = box(), all = [...Object.entries(WAYS).map(([way, make]) => [way, (a, u) => make(d, a, b, u)]), ...(d === '/home/ubuntu' ? Object.entries(AT_HOME).map(([way, make]) => [way, (a) => make(a, b)]) : []), ['nobody starts it', () => {}]];
  b.pm2(); own(b);
  all.forEach(([, make], n) => {
    const a = `ask${n}`, u = `/etc/systemd/system/s${n}.service`;
    b.put(real(b, `${d}/${a}`), `DATA=/home/ubuntu/thing${n}\n`); b.put(`${b.home}/thing${n}/x`, 'x');
    const lines = make(a, u); if (lines) b.put(u, `[Service]\n${lines}\n`);
  });
  const { items } = home(b);
  assert.deepEqual(all.filter((_, n) => at(items, `thing${n}`).can).map(([way]) => way), ['nobody starts it']);
});

test('Ollama goes: what only stands beside it needs nothing of it', () => {
  const b = furnish();
  own(b);
  b.put('/etc/systemd/system/late.service', '[Unit]\nDescription=Starts when ollama has started\nAfter=network.target ollama.service\n# Requires=ollama.service\n[Service]\nExecStart=/opt/late\n');
  b.put('/etc/nginx/sites-enabled/ai', 'server {\n  # proxy_pass http://127.0.0.1:11434/;\n  listen 114340;\n}\n');
  b.put('/etc/cron.d/nightly', '5 3 * * * ubuntu /opt/night.sh\n');
  b.put('/opt/night.sh', '#!/bin/sh\n# no ollama here any more\ntrue\n');
  container(b, 83, [['8:1', '/', '/'], ['8:1', '/usr', '/usr']]);
  // the title of a version, a program that measures, and a value that isn't looked at
  b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'sid-be', versioning: { comment: 'Ollama is gone' }, env: { PORT: '4001' } }]));
  b.process(84, ['du', '-s', '/usr/share/ollama']);
  b.put(`${b.app}/.env`, 'PORT=4001\nWORDS=ollama\n');
  b.put(`${b.home}/other/.env`, 'PORT=4001\nWORDS=http://localhost:11434\n');
  // its own files, a comment, and links that lead elsewhere or nowhere
  b.put('/etc/default/ollama', 'OLLAMA_HOST=127.0.0.1\n');
  b.put('/etc/default/other', '# was for ollama once\nA=1\n');
  b.link('/opt/nowhere', `${b.R}/gone`);
  b.link('/opt/share', `${b.R}/usr/share`);
  b.link('/etc/systemd/system/default.target.wants/ollama.service', `${b.R}/etc/systemd/system/ollama.service`);
  assert.deepEqual([b.item('ollama').can, b.item('ollama').why], [true, null]);
  // a service that is switched off and that nobody starts
  b.put('/etc/systemd/system/old.service', '[Unit]\nRequires=ollama.service\n');
  b.tool('systemctl', '[[ $1 == show ]] && printf "ActiveState=inactive\\nUnitFileState=disabled\\n\\n"');
  assert.equal(b.item('ollama').can, true);
  b.tool('systemctl', '[[ $1 == show ]] && printf "ActiveState=inactive\\nUnitFileState=disabled\\n\\nActiveState=active\\nUnitFileState=enabled\\n"');
  assert.match(b.item('ollama').why, /^old needs it/);
});

test('Ollama stays when the settings of the server could not be read', () => {
  for (const what of ['*find*-xtype*', '*grep*ollama*']) {
    const b = furnish();
    b.put('/etc/cron.d/x', '* * * * * root true\n');
    b.tool('sudo', `[[ $1 == -n ]] && shift\nif [[ "$*" == ${what} ]]; then exit 2; fi\nexec "$@"`);
    assert.deepEqual([b.item('ollama').can, b.item('ollama').why], [false, 'Who uses it could not be looked at, so it stays.'], what);
  }
});

// Each helper has its own endings that count as an answer. What the last search for links or for settings says
// is thrown away by the line that asks, so only the one place where all of them end can see it.
const NOBODY = 'Who uses it could not be looked at, so it stays.';
const ENDS = {
  'the search for links is killed': ['*find*-type*link?036*', 'exit 137', NOBODY],
  'the search for links runs out of time': ['*find*-type*link?036*', 'exit 124', NOBODY],
  'the search for links is not let in somewhere': ['*find*-type*link?036*', 'echo "find: ‘/srv/x’: Permission denied" >&2; exit 1', NOBODY],
  'a folder is gone before the search for links gets there': ['*find*-type*link?036*', 'echo "find: ‘/srv/x’: No such file or directory" >&2; exit 1', null],
  'the search of the settings is killed': ['*grep*--exclude=.env**ollama*', 'exit 137', NOBODY],
  'the search of the settings can\'t read a file': ['*grep*--exclude=.env**ollama*', 'echo "grep: /etc/x: Input/output error" >&2; exit 2', NOBODY],
  'a file is gone before the search of the settings gets there': ['*grep*--exclude=.env**ollama*', 'echo "grep: /etc/x: No such file or directory" >&2; exit 2', null],
  'where the links lead is not said': ['*bash*-c*realpath*', 'exit 137', NOBODY],
};
for (const [name, [what, how, why]] of Object.entries(ENDS)) test(`Ollama, when a helper ends badly: ${name}`, () => {
  const b = furnish();
  own(b);
  b.put('/etc/default/other', 'A=1\n');
  b.link('/opt/share', `${b.R}/usr/share`);
  b.tool('sudo', `[[ $1 == -n ]] && shift\nif [[ "$*" == ${what} ]]; then ${how}; fi\nexec "$@"`);
  const item = b.item('ollama');
  assert.deepEqual([item.can, item.why], [why === null, why]);
});
