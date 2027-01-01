// What is live since 1 January: does it see who uses a thing, when that one can't be seen in the links of /proc?
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { MB, box } = await import(`${at}/care/box.mjs`);
const { furnish } = await import(`${at}/care/furnished.mjs`);
const json = ({ out, err }) => { try { return JSON.parse(out); } catch { throw new Error(`${out}\n${err}`); } };

test('home: a folder a running container has mounted', async () => {
  const b = box(); b.pm2();
  b.put(`${b.home}/n8n/database.sqlite`, MB);
  b.process(80, ['node', '/usr/local/bin/n8n']);
  b.link('/proc/80/fd/3', '/home/node/.n8n/database.sqlite');      // as the kernel shows it: the path inside the container
  b.put('/proc/80/mountinfo', '900 800 0:55 / / rw - overlay overlay rw,lowerdir=/var/lib/docker/overlay2/l/A\n901 900 8:1 /home/ubuntu/n8n /home/node/.n8n rw - ext4 /dev/sda1 rw\n');
  const i = json(b.care(['home'])).items.find((x) => x.name === 'n8n');
  console.log('container:', JSON.stringify(i));
  assert.equal(i.can, false, 'it may be put into the trash');
});
test('home: put away, and the container goes on with it: empty-trash', async () => {
  const b = box(); b.pm2();
  b.put(`${b.home}/n8n/database.sqlite`, MB);
  const { key } = json(b.care(['home'])).items.find((x) => x.name === 'n8n');
  const t = await b.job('trash', key); console.log('trash:', t.end, t.say);
  const where = b.sh('cd "$R/home/ubuntu/.care-trash" && echo *-n8n').trim();
  b.process(80, ['node', '/usr/local/bin/n8n'], { open: [`/home/ubuntu/.care-trash/${where}/database.sqlite`] });      // no container: a plain program that has it open
  const e = await b.job('empty-trash'); console.log('empty:', e.end, e.code, e.say);
  assert.ok(b.there(`${b.home}/.care-trash/${where}/database.sqlite`), 'a file somebody has open right now was deleted for good');
});
for (const [what, plant] of Object.entries({
  'another service needs it (Requires=)': (b) => b.put('/etc/systemd/system/open-webui.service', '[Unit]\nRequires=ollama.service\nAfter=ollama.service\n[Service]\nExecStart=/opt/webui/run\n'),
  'nginx hands a path on to it': (b) => b.put('/etc/nginx/sites-enabled/ai', 'server { location /ai/ { proxy_pass http://127.0.0.1:11434/; } }\n'),
  'a cron line calls it': (b) => b.put('/etc/cron.d/nightly', '5 3 * * * ubuntu /usr/local/bin/ollama run llama3 "sum up" > /tmp/x\n'),
  'its port stands in a file the unit names': (b) => { b.put('/etc/default/ollama', 'OLLAMA_HOST=127.0.0.1:12000\n'); b.put('/etc/systemd/system/ollama.service', '[Service]\nEnvironmentFile=/etc/default/ollama\nExecStart=/usr/local/bin/ollama serve\n');
    b.put('/proc/net/tcp', '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode\n   1: 0100007F:C350 0100007F:2EE0 01 00000000:00000000 00:00000000 00000000  1000        0 777 1 0 100 0 0 10 0\n'); b.process(63, ['node', '/srv/other.js'], { open: ['socket:[777]'] }); },
  'a container has its models mounted': (b) => { b.process(80, ['/bin/webui']); b.link('/proc/80/fd/3', '/models/blobs/sha256-1'); b.put('/proc/80/mountinfo', '900 800 0:55 / / rw - overlay overlay rw\n901 900 8:1 /usr/share/ollama/.ollama/models /models ro - ext4 /dev/sda1 rw\n'); },
})) test(`ollama: ${what}`, () => {
  const b = furnish(); plant(b);
  const i = b.item('ollama'); console.log(`${what}:`, JSON.stringify(i));
  assert.equal(i.can, false);
});
