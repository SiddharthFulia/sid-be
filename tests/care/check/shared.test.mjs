// Two services start the same script, or are given the same settings. One of them is switched off, the other one is not. It is used.
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { look } = await import('./look.mjs');
const { furnish } = await import(`${at}/care/furnished.mjs`);
const { box } = await import(`${at}/care/box.mjs`);
const unit = (l) => `[Service]\nType=oneshot\n${l}\n`;
// systemctl says of one of them that it is off, doesn't run, and nobody wants it
const off = (b, name) => b.tool('systemctl', `if [[ "$*" == *" ${name}."* ]]; then printf 'ActiveState=inactive\\nUnitFileState=disabled\\nWantedBy=\\nRequiredBy=\\nTriggeredBy=\\n'; else printf 'ActiveState=active\\nUnitFileState=enabled\\nWantedBy=multi-user.target\\n'; fi`);
const LINES = { 'the same script': 'ExecStart=/opt/bot/ask', 'the same settings': 'EnvironmentFile=/opt/bot/bot.conf\nExecStart=/usr/bin/true', 'the same .env': 'EnvironmentFile=/opt/bot/.env\nExecStart=/usr/bin/true' };
for (const [what, line] of Object.entries(LINES)) test(`shared: ${what}`, () => {
  const b = furnish(), wrong = []; b.put('/opt/bot/ask', 'curl -s http://127.0.0.1:11434/\n'); b.put('/opt/bot/bot.conf', 'LLM=http://127.0.0.1:11434\n'); b.put('/opt/bot/.env', 'LLM=http://127.0.0.1:11434\n');
  for (const n of ['aa', 'zz']) b.put(`/etc/systemd/system/${n}.service`, unit(line));
  for (const n of ['aa', 'zz', 'nobody']) { off(b, n); const i = look(b); console.log(`${i.can ? 'WRONG' : 'right'} can ${i.can} | ${what}, off: ${n} | ${i.why ?? ''}`); if (i.can) wrong.push(n); }
  assert.deepEqual(wrong, []);
});
test('shared: both are switched off, and it can go', () => {
  const b = furnish(); b.put('/opt/bot/ask', 'curl -s http://127.0.0.1:11434/\n'); for (const n of ['aa', 'zz']) b.put(`/etc/systemd/system/${n}.service`, unit('ExecStart=/opt/bot/ask'));
  b.tool('systemctl', `printf 'ActiveState=inactive\\nUnitFileState=disabled\\nWantedBy=\\nRequiredBy=\\nTriggeredBy=\\n'`); const i = look(b); console.log(`both off: can ${i.free} | ${i.why ?? ''}`); assert.ok(i.free);
});
test('shared: a thing of the home folder that the same script names', () => {
  const b = box(), wrong = []; b.pm2(); b.put(`${b.home}/thing/x`, 'x'); b.put('/opt/bot/ask', 'ls /home/ubuntu/thing\n'); for (const n of ['aa', 'zz']) b.put(`/etc/systemd/system/${n}.service`, unit('ExecStart=/opt/bot/ask'));
  for (const n of ['aa', 'zz']) { off(b, n); const i = JSON.parse(b.care(['home']).out).items.find((x) => x.name === 'thing'); console.log(`${i.can ? 'WRONG' : 'right'} can ${i.can} | home, off: ${n} | ${i.why ?? ''}`); if (i.can) wrong.push(n); }
  assert.deepEqual(wrong, []);
});
