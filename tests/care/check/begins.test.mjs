// A service begins in a folder and starts a script from there. The folder may be the very top one, with and without a slash or a sign.
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { look } = await import('./look.mjs');
const { furnish } = await import(`${at}/care/furnished.mjs`);
const { box } = await import(`${at}/care/box.mjs`);
const unit = (b, lines) => b.put('/etc/systemd/system/bot.service', `[Service]\nType=oneshot\n${lines}\n`);
const timer = (b) => b.put('/etc/systemd/system/bot.timer', '[Timer]\nOnCalendar=monthly\n[Install]\nWantedBy=timers.target\n');
const DIRS = ['/app', '/app/', '-/app', '"/app"', '/srv', '/data', '/opt', '/var/lib/bot', '/var/www', '/srv/bot'];
for (const start of ['/bin/sh ./ask', '-/bin/sh ask.sh']) test(`Ollama: it begins in a folder and starts ${start}`, () => {
  const b = furnish(), wrong = []; timer(b);
  for (const d of DIRS) {
    const bare = d.replace(/^-|"/g, '').replace(/\/$/, ''), f = `${bare}/${start.split(' ')[1].replace('./', '')}`;
    b.put(f, 'curl -s http://127.0.0.1:11434/\n'); unit(b, `WorkingDirectory=${d}\nExecStart=${start}`);
    const i = look(b); console.log(`${i.can ? 'WRONG' : 'right'} can ${i.can} | WorkingDirectory=${d} ; ${start} | ${i.why ?? ''}`); if (i.can) wrong.push(d); b.put(f, 'true\n');
  }
  const i = look(b); console.log(`${i.free ? 'right' : 'WRONG'} can ${i.free} | the same, and nothing asks it | ${i.why ?? ''}`); assert.ok(i.free, 'nobody uses it: it can go');
  assert.deepEqual(wrong, []);
});
test('home: it begins in a top folder, and its script names a folder of the home folder', () => {
  const b = box(), wrong = []; b.pm2(); b.put(`${b.home}/thing/x`, 'x'); b.put(`${b.home}/free/x`, 'x'); timer(b);
  for (const d of ['/app', '-/app', '/srv', '/opt/bot']) {
    const f = `${d.replace(/^-/, '')}/ask`; b.put(f, 'ls /home/ubuntu/thing\n'); unit(b, `WorkingDirectory=${d}\nExecStart=/bin/sh ./ask`);
    const { items } = JSON.parse(b.care(['home']).out), i = items.find((x) => x.name === 'thing'), free = items.find((x) => x.name === 'free');
    console.log(`${i.can || !free.can ? 'WRONG' : 'right'} can ${i.can}, the other ${free.can} | WorkingDirectory=${d} | ${i.why ?? ''}`); if (i.can || !free.can) wrong.push(d); b.put(f, 'true\n');
  }
  assert.deepEqual(wrong, []);
});
