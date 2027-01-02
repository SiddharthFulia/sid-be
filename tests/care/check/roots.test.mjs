// A service keeps its program in a folder that is on no list: is what it starts followed there too?
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { furnish } = await import(`${at}/care/furnished.mjs`);
const ago = (d) => new Date(Date.now() - d * 86_400_000);
const PLACES = ['/usr/share/ollama/.ollama/models/blobs/sha256-1', '/usr/share/ollama/.bashrc', '/usr/local/lib/ollama/libggml.so', '/usr/local/bin/ollama'];
const unused = (b) => {
  b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n');
  if (process.platform === 'win32') b.put('/bin/find', '#!/usr/bin/env bash\nexec /usr/bin/find "${@//%A@/%T@}"\n', { mode: 0o755 });
  for (const p of [...PLACES, `${b.home}/.ollama/history`]) fs.utimesSync(b.at(p), ago(200), ago(200));
};
const ollama = (b) => { const r = b.care(['advice']); let all; try { all = JSON.parse(r.out); } catch { const i = b.item('ollama'); return { can: i.can, verdict: i.can ? 'no advice' : 'keep', why: i.why }; } const i = all.items.find((x) => x.id === 'ollama'); return { can: i.can, verdict: i.advice?.verdict, why: i.advice?.why }; };
const ASK = '#!/bin/sh\ncurl -s http://127.0.0.1:11434/api/generate\n';
const unit = (b, lines) => { b.put('/etc/systemd/system/bot.timer', '[Timer]\nOnCalendar=monthly\n[Install]\nWantedBy=timers.target\n'); b.put('/etc/systemd/system/bot.service', `[Service]\nType=oneshot\n${lines}\n`); };
const USED = {
  'its program lies in /app': (b) => { b.put('/app/ask', ASK); unit(b, 'ExecStart=/app/ask'); },
  'its program lies in /var/lib/bot': (b) => { b.put('/var/lib/bot/ask', ASK); unit(b, 'ExecStart=/var/lib/bot/ask'); },
  'it begins in /app, and its code is a module there': (b) => { b.put('/app/bot/__main__.py', "URL = 'http://127.0.0.1:11434'\n"); unit(b, 'WorkingDirectory=/app\nExecStart=/usr/bin/python3 -m bot'); },
  'cron goes to /app and starts a module there': (b) => { b.put('/app/bot/__main__.py', "URL = 'http://127.0.0.1:11434'\n"); b.put('/etc/cron.d/bot', '5 3 1 * * root cd /app && python3 -m bot\n'); },
  'its program is no text': (b) => { b.put('/opt/bot/bot', Buffer.concat([Buffer.from('7f454c460201010000000000', 'hex'), Buffer.from('\0http://127.0.0.1:11434/api/generate\0')])); unit(b, 'ExecStart=/opt/bot/bot'); },
};
for (const [what, plant] of Object.entries(USED)) test(`somebody uses Ollama each month: ${what}`, () => {
  const b = furnish(); unused(b); plant(b); const a = ollama(b); console.log(`${what} -> ${a.verdict}, can ${a.can}: ${a.why}`);
  assert.ok(!['remove', 'fine', 'no advice'].includes(a.verdict), 'it is recommended although a service uses it');
});
