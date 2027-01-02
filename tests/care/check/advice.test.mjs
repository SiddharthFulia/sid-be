// What the page is told, against the contract in UNUSED.md. Each case is one made-up server.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const UN = process.env.UN.replace(/\\/g, '/'), at = `file:///${UN}/tests`, ASK = fileURLToPath(new URL('./ask.mjs', import.meta.url));
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { MB, BASH } = await import(`${at}/care/box.mjs`);
const { furnish } = await import(`${at}/care/furnished.mjs`);
const SECRET = 'n0b0dy-may-see-this', OWN = '22 1 8:1 / / rw,relatime - ext4 /dev/sda1 rw\n23 22 0:5 / /proc rw - proc proc rw\n';
const DAY = 86_400_000, ago = (d) => new Date(Date.now() - d * DAY);
fs.writeFileSync('read', 'x'); fs.utimesSync('read', ago(50), ago(50)); spawnSync(BASH, ['-c', 'stat read; [[ -f read ]]']);
const KEEPS = Date.now() - fs.statSync('read').atimeMs > 40 * DAY;      // Linux does, bash on Windows changes it
const aged = (b) => { b.put('/proc/self/mountinfo', KEEPS ? OWN : OWN.replace('relatime', 'noatime')); for (const p of ['/usr/share/ollama/.ollama/models/blobs/sha256-1', '/usr/share/ollama/.bashrc', '/usr/local/lib/ollama/libggml.so', '/usr/local/bin/ollama', `${b.home}/.ollama/history`]) fs.utimesSync(b.at(p), ago(200), ago(200)); };
const GOOD = ['remove', 'fine'], VERDICTS = [...GOOD, 'look', 'keep'];

function ask(b, home = false) {
  const out = path.resolve(`${path.basename(b.root)}.json`);
  const r = spawnSync(process.execPath, ['--max-old-space-size=300', ASK, UN, out, ...(home ? ['home'] : [])], { cwd: b.at(b.app), env: { ...process.env, ...b.env, CARE_BASH: BASH, ROOMS: 'off', VAULT_PASSWORD: 'care', VAULT_JWT_SECRET: 'x' }, encoding: 'utf8', timeout: 600_000 });
  if (!fs.existsSync(out)) throw new Error(`no answer: ${r.error ?? ''} ${r.stderr.slice(-1500)}`);
  const said = { ...JSON.parse(fs.readFileSync(out, 'utf8')), err: r.stdout + r.stderr };
  if (said.care.advice === undefined) throw new Error('this version says nothing about what nobody uses');
  return said;
}
/** What must hold whatever is on the server. */
function sound({ care, home, err }, b) {
  const { advice, items } = care, of = new Map(items.map((i) => [i.id, i]));
  assert.ok(advice.lookedAt && !advice.looking, `the look never ended: ${JSON.stringify(advice)}`);
  assert.equal(new Set(advice.ids).size, advice.ids.length, 'an id twice');
  for (const id of advice.ids) { const i = of.get(id); assert.ok(i, `${id} isn't among the items`); assert.equal(i.can, true, `${id} can't go`); assert.ok(GOOD.includes(i.advice.verdict), `${id}: ${i.advice.verdict}`); assert.ok(i.sizeBytes > MB, `${id} is small`); }
  assert.equal(advice.bytes, advice.ids.reduce((n, id) => n + of.get(id).sizeBytes, 0), 'the sum');
  for (const i of [...items, ...(home?.items ?? [])]) {
    const a = i.advice; if (!a) continue; const name = i.id ?? i.name;
    assert.ok(VERDICTS.includes(a.verdict), `${name}: ${a.verdict}`); assert.ok(typeof a.why === 'string' && a.why.length > 5 && a.why.length < 300 && !/[\n<>]/.test(a.why), `${name}: why ${a.why}`);
    assert.ok(Array.isArray(a.usedBy) && a.usedBy.every((u) => typeof u === 'string' && u.length <= 60 && !/[\n/]/.test(u)), `${name}: usedBy ${a.usedBy}`);
    assert.ok(a.lastUsedAt === null || Date.parse(a.lastUsedAt) <= Date.now() + 60_000, `${name}: ${a.lastUsedAt}`);
    if (a.verdict === 'keep') assert.equal(i.can, false, `${name} is used and can go`); if (GOOD.includes(a.verdict)) assert.deepEqual(a.usedBy, [], name);
  }
  for (const i of home?.items ?? []) assert.ok(!i.advice || ['look', 'keep'].includes(i.advice.verdict), `a thing of the home folder is ${i.advice?.verdict}`);
  const all = JSON.stringify(care) + err; assert.ok(!all.includes(SECRET), `a secret: ${all.match(new RegExp(`.{60}${SECRET}`))?.[0]}`); assert.ok(!all.includes('my-secret-plan'), `a name of the home folder without the second key: ${all.match(/.{60}my-secret-plan/)?.[0]}`);
  assert.ok(!JSON.stringify(care.items.map((i) => [i.why, i.advice])).includes(b.R), 'a path of the server');
}
const ollama = (said) => said.care.items.find((i) => i.id === 'ollama');
const show = (what, said) => { const o = ollama(said); console.log(`${what}: ollama ${JSON.stringify(o.advice)} can ${o.can} | ids ${said.care.advice.ids} | ${Math.round(said.ms / 1000)} s`); };

test('nobody uses anything: it is recommended, with the right sum', () => {
  const b = furnish(); aged(b); b.put(`${b.app}/.env`, `SECRET=${SECRET}\nGROQ_API_KEY="${SECRET}"\n`);
  b.put(`${b.home}/my-secret-plan/run.py`, MB); b.process(77, ['python3', `/home/ubuntu/my-secret-plan/run.py`, `--password=${SECRET}`], { cwd: '/home/ubuntu/my-secret-plan', environ: { TOKEN: SECRET } });
  b.process(78, [`<b>${'x'.repeat(200)}\n</b> ${SECRET}`]);
  const said = ask(b, true); show('nobody', said); sound(said, b);
  assert.equal(ollama(said).advice.verdict, KEEPS ? 'remove' : 'look'); assert.equal(said.care.advice.ids.includes('ollama'), KEEPS); for (const id of ['pip-cache', 'npm-cache']) assert.ok(said.care.advice.ids.includes(id), id);
  assert.equal(said.home.items.find((i) => i.name === 'my-secret-plan').advice.verdict, 'keep');
});
const unit = (b, name, words) => b.put(`/etc/systemd/system/${name}`, words);
const dump = (b, more) => b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'sid-be', pm_exec_path: '/home/ubuntu/sid-be/app.js', env: {} }, more]));
const USED = {
  'a timer whose script asks it': (b) => { unit(b, 'sum.timer', '[Timer]\nOnCalendar=daily\n'); unit(b, 'sum.service', `[Service]\nType=oneshot\nEnvironment=TOKEN=${SECRET}\nExecStart=/home/ubuntu/my-secret-plan/sum.sh\n`); b.put(`${b.home}/my-secret-plan/sum.sh`, `#!/bin/sh\nKEY=${SECRET}\ncurl -s localhost:11434/api/generate\n`); },
  'a unit that needs it, stopped but enabled': (b) => unit(b, 'webui.service', '[Unit]\nRequires=ollama.service\n[Service]\nExecStart=/opt/webui/run\n[Install]\nWantedBy=multi-user.target\n'),
  'a link elsewhere into its folder, named by a unit': (b) => { b.link('/opt/ai', `${b.R}/usr/share/ollama`); unit(b, 'ai.service', '[Service]\nExecStart=/opt/run --models /opt/ai/.ollama/models\n'); },
  'nginx hands a path on': (b) => b.put('/etc/nginx/conf.d/ai.conf', 'server { location /ai/ { proxy_pass http://localhost:11434/; } }\n'),
  'cron of another user': (b) => b.put('/var/spool/cron/crontabs/root', `TOKEN=${SECRET}\n5 3 * * * ollama run llama3 x\n`),
  'a program of PM2 with its address in the settings': (b) => { b.process(70, ['node', '/home/ubuntu/my-secret-plan/index.js']); dump(b, { name: 'my-secret-plan', pm_exec_path: '/home/ubuntu/my-secret-plan/index.js', env: { OLLAMA_BASE_URL: 'http://127.0.0.1:11434', TOKEN: SECRET } }); },
  'a program with its address in its words': (b) => b.process(71, ['/opt/litellm/run', '--key', SECRET, '--api-base', 'http://127.0.0.1:11434']),
  'the settings of the site name it': (b) => b.put(`${b.app}/.env`, `GROQ_API_KEY=${SECRET}\nOLLAMA_URL=http://u:${SECRET}@127.0.0.1:11434\n`),
  'a container has its models mounted': (b) => { b.put('/proc/self/mountinfo', OWN); b.process(80, ['/bin/webui']); b.put('/proc/80/mountinfo', ['', b.R].map((p, n) => `90${n} 800 8:1 ${p}/usr/share/ollama/.ollama/models /models${n || ''} ro - ext4 /dev/sda1 rw\n`).join('')); },
  'who uses it can\'t be looked at': (b) => b.tool('sudo', '[[ $1 == -n ]] && shift\nif [[ "$*" == *find*-lname* ]]; then exit 124; fi\nexec "$@"'),
};
for (const [what, plant] of Object.entries(USED)) test(`used: ${what}`, () => {
  const b = furnish(); aged(b); plant(b); const said = ask(b); show(what, said); sound(said, b);
  assert.notEqual(ollama(said).advice?.verdict, 'remove', 'recommended'); assert.ok(!said.care.advice.ids.includes('ollama'), 'chosen');
});
test('without administrator rights: own things are recommended, the system is not, and it says so', () => {
  const b = furnish({ sudo: false }); const said = ask(b); show('own', said); sound(said, b);
  assert.equal(said.care.rights, 'own'); for (const id of ['pip-cache', 'npm-cache']) assert.ok(said.care.advice.ids.includes(id), id); for (const id of ['journal', 'apt-cache', 'old-snaps']) assert.ok(!said.care.advice.ids.includes(id), id);
  assert.notEqual(ollama(said).advice?.verdict, 'remove');
});
