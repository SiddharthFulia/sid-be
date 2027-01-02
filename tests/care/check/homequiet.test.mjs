// A thing of the home folder is in use, and nobody is connected to it or has it open under its own name.
// Nobody can load such a thing again, so none of these may say that it can go.
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { box, MB } = await import(`${at}/care/box.mjs`);
const mounts = (b, more = '') => b.put('/proc/self/mountinfo', `22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n${more}`);
const unit = (b, text) => b.put('/etc/systemd/system/reads-it.service', `[Service]\n${text}\n`);
const second = (b, p = '/home/ubuntu/thing') => ['', b.R].map((r, n) => `${24 + n} 22 8:1 ${r}${p} /mnt/thing rw - ext4 x rw\n`).join('');
const WAYS = {
  'a loop device lies on it': (b) => b.put('/sys/block/loop3/loop/backing_file', '/home/ubuntu/thing/disk.img\n'),
  'it is hung in at a second place, and a program has a file open there': (b) => { mounts(b, second(b)); b.process(70, ['python3', '/opt/x.py'], { open: ['/mnt/thing/disk.img'] }); },
  'it is hung in at a second place, and a service names that': (b) => { mounts(b, second(b)); unit(b, 'ExecStart=/usr/bin/serve /mnt/thing'); },
  'a service reads a file of settings that names it': (b) => { b.put('/etc/default/reads-it', `DATA=${b.home}/thing\n`); unit(b, 'EnvironmentFile=/etc/default/reads-it\nExecStart=/bin/sleep infinity'); },
  'a service is given a file of settings that names it': (b) => { b.put('/etc/chat/conf.yaml', `data: ${b.home}/thing\n`); unit(b, 'ExecStart=/usr/bin/chat --config /etc/chat/conf.yaml'); },
  'a link elsewhere leads to it, and a service names the link': (b) => { b.link('/opt/data', `${b.home}/thing`); unit(b, 'ExecStart=/usr/bin/serve /opt/data'); },
};
const server = () => { const b = box(); b.pm2(); mounts(b); b.put(`${b.home}/thing/disk.img`, MB); return b; };
const thing = (b) => JSON.parse(b.care(['home']).out).items.find((i) => i.name === 'thing');
test('home, quietly: nobody uses it', () => { const i = thing(server()); console.log(`nobody uses it -> can ${i.can} ${i.why ?? ''}`); assert.equal(i.can, true); });
// What is recognised since the beginning. When one of these is red, the cases above prove nothing.
const KNOWN = {
  'control: a service names it': (b) => unit(b, `ExecStart=/usr/bin/serve ${b.home}/thing`),
  'control: a program has a file of it open': (b) => b.process(70, ['python3', '/opt/x.py'], { open: ['/home/ubuntu/thing/disk.img'] }),
  'control: a link in /usr/local/bin leads to it': (b) => b.link('/usr/local/bin/thing', `${b.home}/thing`),
};
for (const [what, plant] of Object.entries({ ...WAYS, ...KNOWN })) test(`home, quietly: ${what}`, () => { const b = server(); plant(b); const i = thing(b); console.log(`${what} -> can ${i.can} ${i.why ?? ''}`); assert.equal(i.can, false, 'a press would take it'); });
// Put away it can still come back. Emptied it can't: this is the one that counts.
const T = '/home/ubuntu/.care-trash/20270101T000000000Z-thing';
const TRASH = {
  'nobody uses it': [() => {}, 'done'],
  'a loop device lies on it': [(b) => b.put('/sys/block/loop3/loop/backing_file', `${T}/disk.img\n`), 'stays'],
  'it is hung in at a second place, and a program has a file open there': [(b) => { mounts(b, second(b, T)); b.process(70, ['python3', '/opt/x.py'], { open: ['/mnt/thing/disk.img'] }); }, 'stays'],
};
for (const [what, [plant, wants]] of Object.entries(TRASH)) test(`trash, quietly: ${what}`, async () => {
  const b = box(); b.pm2(); mounts(b); b.put(`${T}/disk.img`, MB); plant(b);
  const job = await b.job('empty-trash'), still = b.there(`${T}/disk.img`); console.log(`trash, ${what} -> ${job.end}: ${job.lines.at(-1).say} | still there: ${still}`);
  assert.equal(still, wants === 'stays');
});
