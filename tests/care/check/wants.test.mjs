// A path in a unit may have a sign in front of it: `-` (it may be missing, or may fail), and for programs also @ + ! :
// Is what stands behind it followed all the same? And does Ollama's own start link count as somebody else?
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { furnish } = await import(`${at}/care/furnished.mjs`);
const { box } = await import(`${at}/care/box.mjs`);
const DAY = 86_400_000, ago = (d) => new Date(Date.now() - d * DAY), WIN = process.platform === 'win32';
const PLACES = ['/usr/share/ollama/.ollama/models/blobs/sha256-1', '/usr/share/ollama/.bashrc', '/usr/local/lib/ollama/libggml.so', '/usr/local/bin/ollama'];
// As in the tests of the repository: bash on Windows sets the time of reading by looking, so there the time of writing is asked.
const unused = (b) => {
  b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n');
  if (WIN) b.put('/bin/find', '#!/usr/bin/env bash\nexec /usr/bin/find "${@//%A@/%T@}"\n', { mode: 0o755 });
  for (const p of [...PLACES, `${b.home}/.ollama/history`]) fs.utimesSync(b.at(p), ago(200), ago(200));
};
const TIMER = '[Timer]\nOnCalendar=monthly\n[Install]\nWantedBy=timers.target\n';
const ollama = (b) => { const r = b.care(['advice']); let all; try { all = JSON.parse(r.out); } catch { const i = b.item('ollama'); return { can: i.can, verdict: i.can ? 'no advice' : 'keep', why: i.why }; } const i = all.items.find((x) => x.id === 'ollama'); return { can: i.can, verdict: i.advice?.verdict, why: i.advice?.why }; };
const ASK = '#!/bin/sh\ncurl -s http://127.0.0.1:11434/api/generate\n';
const BOT = (line) => (b) => { b.put('/etc/systemd/system/bot.timer', TIMER); b.put('/etc/systemd/system/bot.service', `[Service]\nType=oneshot\n${line}\n`); b.put('/opt/bot/.env', 'LLM_URL=http://127.0.0.1:11434\n'); b.put('/data/jobs/ask', ASK); b.put('/data/settings/bot.conf', 'LLM_URL=http://127.0.0.1:11434\n'); };
const PY = 'ExecStart=/usr/bin/python3 -m bot';
const USED = {
  'its settings in a .env': `EnvironmentFile=/opt/bot/.env\n${PY}`,
  'its settings in a .env, which may be missing (-)': `EnvironmentFile=-/opt/bot/.env\n${PY}`,
  'its settings in another file': `EnvironmentFile=/data/settings/bot.conf\n${PY}`,
  'its settings in another file, which may be missing (-)': `EnvironmentFile=-/data/settings/bot.conf\n${PY}`,
  'a program that asks it': 'ExecStart=/data/jobs/ask',
  'a program that may fail (-)': 'ExecStart=-/data/jobs/ask',
  'a program before it, which may fail (-)': `ExecStartPre=-/data/jobs/ask\n${PY}`,
  'a program with all rights (+)': 'ExecStart=+/data/jobs/ask',
};
for (const [what, line] of Object.entries(USED)) test(`somebody uses Ollama each month: ${what}`, () => {
  const b = furnish(); unused(b); BOT(line)(b); const a = ollama(b); console.log(`${what} -> ${a.verdict}, can ${a.can}: ${a.why}`);
  assert.ok(!['remove', 'fine', 'no advice'].includes(a.verdict), 'it is recommended although a service uses it');
});
for (const [what, sign] of [['a file of settings', ''], ['a file of settings, which may be missing (-)', '-']]) {
  test(`Ollama has ${what} of its own, and starts by itself: it can go`, () => {
    const b = furnish(); unused(b);
    b.put('/etc/default/ollama', 'OLLAMA_HOST=127.0.0.1\n');
    b.put('/etc/systemd/system/ollama.service', `[Unit]\nAfter=network-online.target\n[Service]\nEnvironmentFile=${sign}/etc/default/ollama\nExecStart=/usr/local/bin/ollama serve\nUser=ollama\n[Install]\nWantedBy=default.target\n`);
    b.link('/etc/systemd/system/default.target.wants/ollama.service', `${b.R}/etc/systemd/system/ollama.service`);
    const a = ollama(b); console.log(`own, "${sign}" -> ${a.verdict}, can ${a.can}: ${a.why}`); assert.equal(a.can, true, a.why);
  });
  test(`home: a service has ${what} that names a folder of it`, () => {
    const b = box(); b.pm2(); b.put(`${b.home}/thing/x`, 'x'); b.put('/data/settings/bot.conf', `DATA=${b.home}/thing\n`);
    b.put('/etc/systemd/system/bot.service', `[Service]\nEnvironmentFile=${sign}/data/settings/bot.conf\n${PY}\n`);
    const i = JSON.parse(b.care(['home']).out).items.find((x) => x.name === 'thing'); console.log(`home, "${sign}" -> can ${i.can}: ${i.why ?? ''}`); assert.equal(i.can, false);
  });
}
