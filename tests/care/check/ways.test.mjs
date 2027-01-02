// Each way in which a unit or cron starts a script of its own that asks Ollama, each for several folders; and the same lines when the script asks nobody.
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { look } = await import('./look.mjs');
const { default: fs } = await import('node:fs');
const { furnish } = await import(`${at}/care/furnished.mjs`);
const { box } = await import(`${at}/care/box.mjs`);
const U = '/etc/systemd/system/bot.service', D = '/etc/systemd/system/bot.service.d/10.conf', P = '/usr/lib/systemd/system/bot.service', C = '/etc/cron.d/bot', unit = (l) => `[Service]\nType=oneshot\n${l}\n`, cron = (l) => `5 3 1 * * root ${l}\n`;
// d: the folder; what the script is called there
const WAYS = {
  'the whole path': [(d) => ({ [U]: unit(`ExecStart=${d}/ask`) })],
  'sh -c with the whole path': [(d) => ({ [U]: unit(`ExecStart=/bin/sh -c "sleep 1; ${d}/ask --now"`) })],
  'sh -c with cd': [(d) => ({ [U]: unit(`ExecStart=/bin/sh -c 'cd ${d} && ./ask'`) })],
  'begins there, ./': [(d) => ({ [U]: unit(`WorkingDirectory=${d}\nExecStart=/bin/sh ./ask`) })],
  'begins there, no ending and no ./': [(d) => ({ [U]: unit(`WorkingDirectory=${d}\nExecStart=/bin/sh ask`) })],
  'the folder in a file beside it': [(d) => ({ [D]: unit(`WorkingDirectory=${d}`), [U]: unit('ExecStart=/bin/sh ./ask') })],
  'the program in a file beside a unit of a package': [(d) => ({ [P]: unit(`WorkingDirectory=${d}`), [D]: unit('ExecStart=\nExecStart=/bin/sh ./ask') })],
  'settings with a sign': [(d) => ({ [U]: unit(`EnvironmentFile=-${d}/ask\nExecStart=/usr/bin/true`) })],
  'a line of cron, cd': [(d) => ({ [C]: cron(`cd ${d} && sh ask >/dev/null 2>&1`) })],
  'a line of cron, the whole path': [(d) => ({ [C]: cron(`${d}/ask`) })],
};
const FOLDERS = (process.env.FOLDERS ?? 'app,opt/chat,home/ubuntu/bot').split(',').map((f) => `/${f}`);
for (const d of FOLDERS) test(`ways: ${d}`, () => {
  const wrong = [], tight = [], b = furnish(), say = (i) => `can ${i.can} | ${i.why ?? ''}`;
  for (const [way, [files]] of Object.entries(WAYS)) {
    const put = files(d), on = (text) => { b.put(`${d}/ask`, text); for (const [f, t] of Object.entries(put)) b.put(f, t); return look(b); };
    const used = on('curl -s http://127.0.0.1:11434/\n'), free = on('true\n');
    console.log(`${used.can ? 'WRONG' : 'right'} ${d}, ${way}: ${say(used)}`); if (used.can) wrong.push(way);
    if (!free.free) { console.log(`TIGHT ${d}, ${way}, asks nobody: ${say(free)}`); tight.push(way); }
    for (const f of Object.keys(put)) fs.rmSync(b.at(f), { force: true });
  }
  assert.deepEqual([wrong, tight], [[], []]);
});
test('ways: the home folder is where cron of a person begins, and ~, %h and $HOME without a slash', () => {
  const b = box(), wrong = []; b.pm2(); b.put(`${b.home}/thing/x`, 'x'); b.put(`${b.home}/free/x`, 'x'); b.put(`${b.home}/ask`, 'ls /home/ubuntu/thing\n');
  const ask = (what) => { const { items } = JSON.parse(b.care(['home']).out), i = items.find((x) => x.name === 'thing'), f = items.find((x) => x.name === 'free'); console.log(`${i.can || !f.can ? 'WRONG' : 'right'} thing ${i.can}, free ${f.can} | ${what} | ${i.why ?? ''} ${f.why ?? ''}`); if (i.can || !f.can) wrong.push(what); };
  for (const w of ['~', '%h', '-~', '/home/ubuntu']) { b.put(U, unit(`User=ubuntu\nWorkingDirectory=${w}\nExecStart=/bin/sh ./ask`)); ask(`WorkingDirectory=${w}`); }
  fs.rmSync(b.at(U)); for (const l of ['sh ./ask', 'cd ~ && ./ask', 'cd $HOME && sh ask', 'cd && ./ask']) { b.tool('crontab', `cat <<'X'\n5 3 1 * * ${l}\nX`); b.put('/var/spool/cron/crontabs/ubuntu', `5 3 1 * * ${l}\n`); ask(`cron: ${l}`); }
  assert.deepEqual(wrong, []);
});
// Plain words in such lines are mostly no files of anybody. What has such a name has to stay free.
test('ways: plain words hold nothing', () => {
  const b = box(), N = ['daily', 'run', 'date', 'update', 'ubuntu', 'start', 'sync', 'app', 'job', 'tool']; b.pm2(); for (const n of N) b.put(`${b.home}/${n}/x`, 'x'); for (const n of ['check', 'weekly', 'now']) b.put(`${b.home}/${n}`, 'echo hello\n');
  b.put('/etc/cron.d/x', '5 3 * * * root update daily && run start --job=check now\n@daily ubuntu sync tool date\n'); b.put('/var/spool/cron/crontabs/ubuntu', '5 3 * * * date > /dev/null; sync\n'); b.put(U, unit('WorkingDirectory=/app\nExecStart=/usr/bin/tool start --app job ubuntu')); b.put('/app/tool', 'x\n');
  const { items } = JSON.parse(b.care(['home']).out), held = items.filter((i) => !i.can && [...N, 'check', 'weekly', 'now'].includes(i.name)).map((i) => `${i.name}: ${i.why}`); console.log('held by plain words:', held);
  // The live script already holds these four, because a line of cron or a unit has the word by itself.
  assert.deepEqual(held.filter((h) => !/^(date|sync|tool|ubuntu):/.test(h)), []);
});
