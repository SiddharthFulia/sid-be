const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { look } = await import('./look.mjs');
const { furnish } = await import(`${at}/care/furnished.mjs`);
const { box } = await import(`${at}/care/box.mjs`);
const CONF = '/data/settings/bot.conf', ENV = '/opt/bot/.env', ASK = '/data/jobs/ask', PY = 'ExecStart=/usr/bin/python3 -m bot';
const bot = () => {
  const b = furnish();
  b.put(ENV, 'LLM_URL=http://127.0.0.1:11434\n'); b.put(CONF, 'LLM_URL=http://127.0.0.1:11434\n'); b.put(ASK, '#!/bin/sh\ncurl -s http://127.0.0.1:11434/api/generate\n');
  b.put('/data/jobs/other', '#!/bin/sh\ntrue\n'); b.put(`${b.home}/jobs/ask`, 'curl -s http://127.0.0.1:11434/\n');
  b.put('/etc/systemd/system/bot.timer', '[Timer]\nOnCalendar=monthly\n[Install]\nWantedBy=timers.target\n');
  const unit = (lines) => b.put('/etc/systemd/system/bot.service', `[Service]\nType=oneshot\n${lines}\n`);
  return { b, unit, can: (lines) => { unit(lines); return look(b); } };
};
const ask = (title, lines, want) => test(title, () => {
  const { can } = bot(), wrong = [];
  for (const l of lines) { const i = can(l), is = want ? i.free : i.can; if (is !== want) wrong.push(l); console.log(`${is === want ? 'right' : 'WRONG'} can ${is} | ${l.replace(/\n/g, ' ; ')} | ${i.why ?? ''}`); }
  assert.deepEqual(wrong, []);
});
// The usual place for settings. Lines with /etc are not followed like the others, so the sign matters there as well.
const E = '/etc/default/bot', put = { address: 'LLM_URL=http://127.0.0.1:11434\n', name: 'OLLAMA_URL=http://ai:80\n', folder: 'MODELS=/usr/share/ollama/.ollama/models\n' };
for (const [what, text] of Object.entries(put)) test(`settings below /etc hold its ${what}`, () => {
  const { b, can } = bot(), wrong = []; b.put(E, text);
  for (const s of ['', '-']) { const i = can(`EnvironmentFile=${s}${E}\n${PY}`); console.log(`${i.can ? 'WRONG' : 'right'} can ${i.can} | ${what} in ${s}${E} | ${i.why ?? ''}`); if (i.can) wrong.push(s); }
  assert.deepEqual(wrong, []);
});
test('a script below /etc is started by a service', () => {
  const { b, can } = bot(), wrong = []; b.put('/etc/bot/ask', 'curl -s http://127.0.0.1:11434/\n');
  for (const s of ['', '-', '+']) { const i = can(`ExecStart=${s}/etc/bot/ask`); console.log(`${i.can ? 'WRONG' : 'right'} can ${i.can} | ExecStart=${s}/etc/bot/ask | ${i.why ?? ''}`); if (i.can) wrong.push(s); }
  assert.deepEqual(wrong, []);
});
