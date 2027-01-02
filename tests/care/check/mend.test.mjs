// The other direction of live.test.mjs: what nobody uses still goes, and nobody is refused without a reason.
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { MB, box } = await import(`${at}/care/box.mjs`);
const { furnish } = await import(`${at}/care/furnished.mjs`);
const json = ({ out, err }) => { try { return JSON.parse(out); } catch { throw new Error(`${out}\n${err}`); } };
const list = (b) => json(b.care(['home']));
const OWN = '22 1 8:1 / / rw - ext4 /dev/sda1 rw\n';

// Services that have a namespace of their own (ProtectHome, PrivateTmp), a container with other folders, one with the whole disk.
const strangers = (b) => {
  b.put('/proc/self/mountinfo', OWN);
  b.process(201, ['/usr/lib/systemd/systemd-resolved']); b.put('/proc/201/mountinfo', `700 1 8:1 / / ro - ext4 /dev/sda1 rw\n701 700 8:1 /home /home ro - ext4 /dev/sda1 rw\n702 700 8:1 /usr /usr ro - ext4 /dev/sda1 rw\n703 700 8:1 /tmp/systemd-private-x/tmp /tmp rw - ext4 /dev/sda1 rw\n`);
  b.process(202, ['/bin/node_exporter']); b.put('/proc/202/mountinfo', '800 1 0:55 / / rw - overlay overlay rw\n801 800 8:1 / /host ro - ext4 /dev/sda1 rw\n802 800 8:1 /var/lib/docker/volumes/x/_data /data rw - ext4 /dev/sda1 rw\n803 800 0:77 /home/ubuntu/old /sys/other rw - tmpfs tmpfs rw\n');
  b.process(203, ['redis-server']); b.link('/proc/203/fd/3', '/data/dump.rdb'); b.put('/proc/203/mountinfo', '900 1 0:56 / / rw - overlay overlay rw\n901 900 8:1 /home/ubuntu/older /data rw - ext4 /dev/sda1 rw\n');
};

test('the home folder: what nobody uses goes, through the trash, with strangers about', async () => {
  const b = box(); b.pm2(); strangers(b);
  b.put(`${b.home}/old/film.mp4`, 3 * MB); b.put(`${b.home}/older/x`, MB);
  const first = list(b); console.log(JSON.stringify(first.items.map((i) => [i.name, i.can, i.why])));
  const old = first.items.find((i) => i.name === 'old');
  assert.equal(old.can, true, 'refused without a reason');
  assert.equal(first.items.find((i) => i.name === 'older').can, false, '`older` is mounted, `old` only begins like it');
  const t = await b.job('trash', old.key); assert.equal(t.end, 'done', t.say);
  const e = await b.job('empty-trash'); console.log(e.end, e.say);
  assert.equal(e.end, 'done'); assert.ok(e.freedBytes >= 3 * MB); assert.equal(b.there(`${b.home}/.care-trash`), false);
});
test('the trash: one thing in use keeps it, and as soon as nobody has it any more it goes', async () => {
  const b = box(); b.pm2(); b.put('/proc/self/mountinfo', OWN);
  b.put(`${b.home}/a/one`, MB); b.put(`${b.home}/b/two`, MB);
  for (const n of ['a', 'b']) assert.equal((await b.job('trash', list(b).items.find((i) => i.name === n).key)).end, 'done');
  const where = b.sh('cd "$R/home/ubuntu/.care-trash" && echo *-b').trim();
  b.process(80, ['node', '/srv/x.js'], { open: [`/home/ubuntu/.care-trash/${where}/two`] });
  const no = await b.job('empty-trash'); console.log('in use:', no.end, no.code, no.say);
  assert.ok(b.there(`${b.home}/.care-trash/${where}/two`), 'the open one went'); assert.notEqual(no.end, 'done', 'called done');
  assert.doesNotMatch(JSON.stringify(no.lines), /care-trash|\/home|-b"/, 'a path in the log of the job');
  const back = list(b).trash.find((i) => i.name === 'b'); assert.equal((await b.job('untrash', back.key)).end, 'done', 'it can be put back');
  b.gone(80); b.process(80, ['node', '/srv/x.js'], { open: ['/home/ubuntu/b/two'] });      // the kernel moves the link along with the thing
  assert.equal((await b.job('trash', list(b).items.find((i) => i.name === 'b').key)).code, 'REFUSED', 'put away again while it is open');
  b.gone(80); assert.equal((await b.job('trash', list(b).items.find((i) => i.name === 'b').key)).end, 'done');
  const yes = await b.job('empty-trash'); console.log('free:', yes.end, yes.say); assert.equal(yes.end, 'done'); assert.equal(b.there(`${b.home}/.care-trash`), false);
});
test('the trash: a running container has one of its things mounted', async () => {
  const b = box(); b.pm2(); b.put('/proc/self/mountinfo', OWN); b.put(`${b.home}/n8n/database.sqlite`, MB);
  assert.equal((await b.job('trash', list(b).items[0].key)).end, 'done');
  const where = b.sh('cd "$R/home/ubuntu/.care-trash" && echo *-n8n').trim();
  b.process(80, ['node', '/usr/local/bin/n8n']); b.link('/proc/80/fd/3', '/home/node/.n8n/database.sqlite');
  b.put('/proc/80/mountinfo', ['', b.R].map((p, n) => `90${n} 800 8:1 ${p}/home/ubuntu/.care-trash/${where} /home/node/.n8n${n || ''} rw - ext4 /dev/sda1 rw\n`).join(''));
  const e = await b.job('empty-trash'); console.log(e.end, e.say); assert.ok(b.there(`${b.home}/.care-trash/${where}/database.sqlite`), 'deleted under a container');
});
test('the trash: who uses it can\'t be looked at, then nothing goes', async () => {
  const b = box(); b.pm2(); b.put(`${b.home}/a/one`, MB); assert.equal((await b.job('trash', list(b).items[0].key)).end, 'done');
  b.tool('sudo', '[[ $1 == -n ]] && shift\nif [[ "$*" == *find*-lname* ]]; then exit 124; fi\nexec "$@"');
  const e = await b.job('empty-trash'); console.log(e.end, e.say); assert.notEqual(e.end, 'done'); assert.ok(b.sh('ls "$R/home/ubuntu/.care-trash"').trim());
});
test('without administrator rights the trash is still emptied', async () => {
  const b = box({ sudo: false }); b.pm2(); strangers(b); b.put(`${b.home}/a/one`, MB);
  const a = list(b).items.find((i) => i.name === 'a'); console.log(JSON.stringify(a)); assert.equal(a.can, true);
  assert.equal((await b.job('trash', a.key)).end, 'done'); const e = await b.job('empty-trash'); console.log(e.end, e.say); assert.equal(e.end, 'done', 'refused for lack of rights');
});

const HARMLESS = {
  'nobody at all': () => {},
  'strangers in namespaces of their own': strangers,
  'a service that only starts after it': (b) => b.put('/etc/systemd/system/other.service', '[Unit]\nDescription=Not for ollama\nAfter=ollama.service network.target\n[Service]\nExecStart=/opt/x\n'),
  'nginx with other ports, and a comment': (b) => b.put('/etc/nginx/sites-enabled/site', 'server {\n  # once: proxy_pass http://127.0.0.1:11434/;\n  location /api { proxy_pass http://127.0.0.1:4001; }\n  location /x { proxy_pass http://127.0.0.1:11435; }\n  listen 114340;\n}\n'),
  'a cron line that is switched off': (b) => b.put('/etc/cron.d/nightly', '# 5 3 * * * ubuntu /usr/local/bin/ollama run x\nMAILTO=x\n5 3 * * * ubuntu /bin/true\n'),
  'its own unit, its own link, its own settings': (b) => { b.link('/etc/systemd/system/default.target.wants/ollama.service', `${b.R}/etc/systemd/system/ollama.service`); b.put('/etc/default/ollama', 'OLLAMA_HOST=127.0.0.1\nOLLAMA_MODELS=/usr/share/ollama/.ollama/models\n'); b.put('/etc/systemd/system/ollama.service', '[Unit]\nAfter=network-online.target\n[Service]\nEnvironmentFile=-/etc/default/ollama\nExecStart=/usr/local/bin/ollama serve\nUser=ollama\n[Install]\nWantedBy=default.target\n'); },
  'a file of settings that isn\'t there': (b) => b.put('/etc/systemd/system/ollama.service', '[Service]\nEnvironmentFile=-/etc/default/none\nExecStart=/usr/local/bin/ollama serve\nUser=ollama\n'),
};
for (const [what, plant] of Object.entries(HARMLESS)) test(`ollama still goes: ${what}`, async () => {
  const b = furnish(); plant(b);
  const i = b.item('ollama'); console.log(`${what}:`, JSON.stringify(i)); assert.equal(i.can, true, i.why);
  const r = await b.job('clean', 'ollama'); assert.equal(r.end, 'done', JSON.stringify(r.lines));
  for (const p of ['/usr/share/ollama', '/usr/local/lib/ollama', '/usr/local/bin/ollama', '/etc/systemd/system/ollama.service']) assert.equal(b.there(p), false, p);
  if (what.startsWith('its own unit')) assert.ok(!b.there('/etc/systemd/system/default.target.wants/ollama.service'), 'its link stays behind');
});
