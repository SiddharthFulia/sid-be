// Every sign systemd allows before a path, one and several, in each kind of line. And the press itself: what it really deletes.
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
  b.put('/data/quiet/other', '#!/bin/sh\ntrue\n'); b.put(`${b.home}/jobs/ask`, 'curl -s http://127.0.0.1:11434/\n');
  b.put('/etc/systemd/system/bot.timer', '[Timer]\nOnCalendar=monthly\n[Install]\nWantedBy=timers.target\n');
  const unit = (lines) => b.put('/etc/systemd/system/bot.service', `[Service]\nType=oneshot\n${lines}\n`);
  return { b, unit, can: (lines) => { unit(lines); return look(b); } };
};
const ask = (title, lines, want) => test(title, () => {
  const { can } = bot(), wrong = [];
  for (const l of lines) { const i = can(l), is = want ? i.free : i.can; if (is !== want) wrong.push(l); console.log(`${is === want ? 'right' : 'WRONG'} can ${is} | ${l.replace(/\n/g, ' ; ')} | ${i.why ?? ''}`); }
  assert.deepEqual(wrong, []);
});
ask('a service uses it: without a sign', [`EnvironmentFile=${ENV}\n${PY}`, `EnvironmentFile=${CONF}\n${PY}`, `ExecStart=${ASK}`], false);
ask('a service uses it: one sign', [`EnvironmentFile=-${ENV}\n${PY}`, `EnvironmentFile=-${CONF}\n${PY}`, `EnvironmentFile="-${CONF}"\n${PY}`, ...['-', '@', '+', '!', ':'].map((s) => `ExecStart=${s}${ASK}`), `ExecStartPre=-${ASK}\n${PY}`, `ExecStopPost=-${ASK}\n${PY}`, `WorkingDirectory=-/data/jobs\nExecStart=/bin/sh ./ask`], false);
ask('a service uses it: several signs', ['!!', '-+', '+-', '-@', '@-', '-:', ':-', '-!!', '-@:+', '@-:!'].map((s) => `ExecStart=${s}${ASK}`), false);
ask("a service uses it: a sign before a short form of the home folder", ["ExecStart=-%h/jobs/ask"], false);
ask('nobody uses it: signs before what is harmless', [`ExecStart=-/data/quiet/other`, `ExecStartPre=-/bin/mkdir -p /data/x\n${PY}`, `ExecStart=-/usr/bin/true --a -b -- -c`], true);
test('nobody uses it: signs in its own unit, and its own link', () => {
  const b = furnish(), wrong = [];
  b.put('/etc/default/ollama', 'OLLAMA_HOST=127.0.0.1\n'); b.link('/etc/systemd/system/default.target.wants/ollama.service', `${b.R}/etc/systemd/system/ollama.service`);
  for (const [env, start] of [['', ''], ['-', ''], ['', '-'], ['-', '-'], ['-', '+']]) {
    b.put('/etc/systemd/system/ollama.service', `[Service]\nEnvironmentFile=${env}/etc/default/ollama\nExecStart=${start}/usr/local/bin/ollama serve\nUser=ollama\n[Install]\nWantedBy=default.target\n`);
    const i = look(b); console.log(`${i.free ? 'right' : 'WRONG'} can ${i.free} | own "${env}" "${start}" | ${i.why ?? ''}`); if (!i.free) wrong.push([env, start]);
  }
  assert.deepEqual(wrong, []);
});
test('the press: Ollama, while a service with a sign uses it', async () => {
  const { b, unit } = bot(); unit(`EnvironmentFile=-${CONF}\n${PY}`);
  const r = await b.job('clean', 'ollama'), there = b.there('/usr/share/ollama/.ollama/models/blobs/sha256-1');
  console.log(`the press: ${r.end} ${r.code ?? ''}, its models are ${there ? 'there' : 'GONE'}`); assert.ok(there);
});
for (const sign of ['', '-']) test(`home and trash: a service reads a file, "${sign}", that names a folder of it`, async () => {
  const b = box(), T = '/home/ubuntu/.care-trash/20270101T000000000Z-thing'; b.pm2(); b.put(`${b.home}/thing/x`, 'x'); b.put(`${T}/x`, 'x');
  b.put('/etc/systemd/system/bot.service', `[Service]\nEnvironmentFile=${sign}${CONF}\n${PY}\n`); b.put(CONF, `A=/home/ubuntu/thing\nB=${T}\n`);
  const i = JSON.parse(b.care(['home']).out).items.find((x) => x.name === 'thing'); const r = await b.job('empty-trash'), there = b.there(`${T}/x`);
  console.log(`home "${sign}": can ${i.can} ${i.why ?? ''} | emptying: ${r.end}, the thing in the trash is ${there ? 'there' : 'GONE'}`); assert.deepEqual([i.can, there], [false, true]);
});
ask('controls: a working folder without a sign, and a program before it', [`WorkingDirectory=/data/jobs\nExecStart=/bin/sh ./ask`, `ExecStartPre=${ASK}\n${PY}`], false);
test('home: a service names a folder of it directly, with and without a sign', () => {
  const b = box(), wrong = []; b.pm2(); b.put(`${b.home}/thing/run`, 'x');
  for (const s of ['', '-', '+', '-@']) { b.put('/etc/systemd/system/bot.service', `[Service]\nExecStart=${s}/home/ubuntu/thing/run\n`); const i = JSON.parse(b.care(['home']).out).items.find((x) => x.name === 'thing'); console.log(`${i.can ? 'WRONG' : 'right'} can ${i.can} | home, ExecStart=${s}<thing>/run | ${i.why ?? ''}`); if (i.can) wrong.push(s); }
  assert.deepEqual(wrong, []);
});
ask('a service uses it: its settings are given by a pattern', [`EnvironmentFile=/data/settings/*.conf\n${PY}`, `EnvironmentFile=-/data/settings/b*t.conf  \n${PY}`, `EnvironmentFile="-/data/settings/[a-c]ot.conf"\n${PY}`, `EnvironmentFile=-/opt/bot/.e*\n${PY}`], false);
ask('nobody uses it: patterns that fit nothing, or only what is harmless', [`EnvironmentFile=-/data/nothing/*.conf\n${PY}`, `EnvironmentFile=-/data/quiet/oth*\n${PY}`], true);
