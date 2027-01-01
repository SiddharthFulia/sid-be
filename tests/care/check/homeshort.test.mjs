// A thing of the home folder is called by a short name, or by a link among the programs of the system.
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { box, MB } = await import(`${at}/care/box.mjs`);
const mounts = (b) => b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n');
const unit = (b, text) => b.put('/etc/systemd/system/reads-it.service', `[Service]\n${text}\n`);
const cron = (b, line) => b.tool('crontab', `echo '${line}'`);
const WAYS = {
  'nobody uses it': [() => {}, true],
  'control: cron calls it by its whole name': [(b) => cron(b, `5 3 * * * ${b.home}/thing/run.sh`), false],
  'cron calls it from the home folder, ./thing/run.sh': [(b) => cron(b, '5 3 * * * ./thing/run.sh'), false],
  'cron calls it without ./': [(b) => cron(b, '5 3 * * * bash thing/run.sh'), false],
  'cron goes into it first': [(b) => cron(b, '5 3 * * * cd thing && ./run.sh'), false],
  // These begin in /, not in the home folder, and it is only a word in them.
  'a script of cron.daily has the same word': [(b) => b.put('/etc/cron.daily/other', '#!/bin/sh\nset -e\nfor thing in one two; do logger "$thing"; done\n'), true],
  'cron of root, which begins in /root, has the same word': [(b) => b.put('/etc/cron.d/other', '5 3 * * * root echo thing\n'), true],
  'a service stands in the home folder and calls it': [(b) => unit(b, `WorkingDirectory=${b.home}\nExecStart=/bin/bash thing/run.sh`), false],
  'a link in /usr/bin leads to it': [(b) => b.link('/usr/bin/thing', `${b.home}/thing/run.sh`), false],
  'a link in /usr/lib leads to it': [(b) => b.link('/usr/lib/thing', `${b.home}/thing`), false],
};
for (const [what, [plant, can]] of Object.entries(WAYS)) test(`home, short: ${what}`, () => {
  const b = box(); b.pm2(); mounts(b); b.put(`${b.home}/thing/run.sh`, '#!/bin/sh\n'); b.put(`${b.home}/thing/data`, MB); plant(b);
  const i = JSON.parse(b.care(['home']).out).items.find((x) => x.name === 'thing');
  console.log(`${what} -> can ${i.can} ${i.why ?? ''}`); assert.equal(i.can, can);
});
