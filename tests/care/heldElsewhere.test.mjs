// Who uses a thing although no link of a process says so by its name: a container that has it hung in, a
// service, a web server or a line of cron that comes back for it. And the trash, which is emptied only of
// what nobody uses any more.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { MB, box } from './box.mjs';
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
  'a program got its address when it was started': [(b) => b.process(71, ['/opt/litellm/run', '--api-base', 'http://127.0.0.1:11434']), 'run was started with its name, so it stays.'],
  'a program of PM2 has its address, and is stopped': [(b) => b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'bot', status: 'stopped', env: { LLM: 'http://localhost:11434' } }])), 'A program of PM2 names it, so it stays.'],
  'the list of PM2 can\'t be read': [(b) => b.put(`${b.home}/.pm2/dump.pm2`, '[{"name": "bo'), 'Who uses it could not be looked at, so it stays.'],
  'a line in the settings of the site': [(b) => b.put(`${b.app}/.env`, 'PORT=4001\nexport OLLAMA_URL=http://somewhere\n'), 'A line in the settings of the site names it, so it stays.'],
  'its port stands in a file with its settings': [(b) => {
    b.put('/etc/default/ollama', 'OLLAMA_HOST="0.0.0.0:12000"\n');
    b.put('/etc/systemd/system/ollama.service', '[Service]\nEnvironmentFile=-/etc/default/none\nEnvironmentFile=/etc/default/ollama\nExecStart=/usr/local/bin/ollama serve\n');
    b.put('/proc/net/tcp', '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode\n   1: 0100007F:C350 0100007F:2EE0 01 00000000:00000000 00:00000000 00000000  1000        0 777 1 0 100 0 0 10 0\n');
    b.process(63, ['node', '/srv/other.js'], { open: ['socket:[777]'] });
  }, 'node is connected to it right now.'],
};
for (const [name, [plant, why]] of Object.entries(NEEDS)) test(`Ollama stays: ${name}`, async () => {
  const b = furnish();
  plant(b);
  const before = b.all(), item = b.item('ollama');
  assert.deepEqual([item.can, item.why], [false, why]);
  const job = await b.job('clean', 'ollama');
  assert.equal(job.code, 'NOT_DONE');
  assert.deepEqual(b.all(), before);
  assert.ok(!b.calls().some((c) => c.startsWith('systemctl stop')));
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
