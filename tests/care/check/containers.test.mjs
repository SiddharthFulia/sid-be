// The other fault again: two containers as Docker writes them down, one that runs and one that was stopped, on a server whose kernel lets nobody read what it guards.
// Only what they have mounted may stay because of them.
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { box, MB } = await import(`${at}/care/box.mjs`);
const { furnish } = await import(`${at}/care/furnished.mjs`);
const MASKED = ['/proc/asound', '/proc/acpi', '/proc/interrupts', '/proc/kcore', '/proc/keys', '/proc/latency_stats', '/proc/timer_list', '/proc/timer_stats', '/proc/sched_debug', '/proc/scsi', '/sys/firmware', '/sys/devices/virtual/powercap'];
const GUARDED = ['/proc/bus', '/proc/fs', '/proc/irq', '/proc/sys', '/proc/sysrq-trigger'];
const docker = (b) => {
  const one = (id, running, binds, more = {}) => {
    const d = `/var/lib/docker/containers/${id}`;
    b.put(`${d}/config.v2.json`, JSON.stringify({ StreamConfig: {}, State: { Running: running, Pid: running ? 4242 : 0 }, ID: id, Path: '/usr/local/bin/docker-entrypoint.sh', Args: ['node', 'packages/cli/bin/n8n'], Config: { Env: ['PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin', 'HOME=/home/node'], WorkingDir: '/home/node', Volumes: { '/data': {} } }, HostnamePath: `${d}/hostname`, HostsPath: `${d}/hosts`, ResolvConfPath: `${d}/resolv.conf`, LogPath: `${d}/${id}-json.log`, MountPoints: Object.fromEntries(binds.map(([s, t]) => [t, { Source: s, Destination: t, RW: true, Type: 'bind' }])), ...more }));
    b.put(`${d}/hostconfig.json`, JSON.stringify({ Binds: binds.map((x) => x.join(':')), LogConfig: { Type: 'json-file' }, RestartPolicy: { Name: running ? 'always' : 'no' }, MaskedPaths: MASKED, ReadonlyPaths: GUARDED }));
    b.put(`${d}/hostname`, `${id}\n`); b.put(`${d}/hosts`, '127.0.0.1 localhost\n'); b.put(`${d}/resolv.conf`, 'nameserver 127.0.0.53\n'); b.put(`${d}/${id}-json.log`, '{"log":"hello"}\n');
  };
  one('0a1b', false, [[`${b.home}/held`, '/home/node/.n8n']]); one('9c8d', true, [['/var/run/docker.sock', '/var/run/docker.sock'], ['/opt/shown', '/data']]);
  b.put('/opt/shown/x', 'x'); for (const f of ['interrupts', 'kcore', 'keys', 'kmsg', 'latency_stats', 'sched_debug', 'sysrq-trigger', 'timer_list']) b.put(`/proc/${f}`, 'x\n'); b.put('/sys/firmware/fdt', 'x\n');
  b.tool('grep', 'rc=0; /usr/bin/grep "$@" || rc=$?\nfor a in "$@"; do if [[ $a == */proc/[a-z]* && $a != */proc/self* && $a != */proc/net* && $a != */proc/swaps && $a != */proc/mounts || $a == */sys/firmware* ]] && [[ -f $a ]]; then echo "grep: $a: Input/output error" >&2; rc=2; fi; done\nexit "$rc"');
};
const mounts = (b) => b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n');
test('two containers: only what one of them has mounted stays in the home folder', () => {
  const b = box(); b.pm2(); mounts(b); for (const n of ['held', 'alone', 'my things', 'data', 'node']) b.put(`${b.home}/${n}/x`, 'x'); docker(b);
  const { items } = JSON.parse(b.care(['home']).out); const said = Object.fromEntries(items.map((i) => [i.name, `${i.can} ${i.why ?? ''}`.trim()])); console.log(said);
  assert.match(said.held, /^false/); assert.deepEqual(['alone', 'my things', 'data', 'node'].map((n) => said[n]), ['true', 'true', 'true', 'true']);
});
test('two containers: Ollama beside them can still go', () => {
  const b = furnish(); mounts(b); docker(b); const i = JSON.parse(b.care(['state']).out).items.find((x) => x.id === 'ollama'); console.log('ollama', i.can, i.why ?? ''); assert.equal(i.can, true);
});
test('two containers: a container that has Ollama mounted still holds it', () => {
  const b = furnish(); mounts(b); docker(b); const f = '/var/lib/docker/containers/9c8d/hostconfig.json'; b.put(f, JSON.stringify({ Binds: ['/usr/share/ollama/.ollama:/root/.ollama'], MaskedPaths: MASKED, ReadonlyPaths: GUARDED }));
  const i = JSON.parse(b.care(['state']).out).items.find((x) => x.id === 'ollama'); console.log('ollama, mounted', i.can, i.why ?? ''); assert.equal(i.can, false); assert.doesNotMatch(i.why, /could not be looked at/);
});
test('two containers: the trash is emptied of what nobody uses', async () => {
  const b = box(); b.pm2(); mounts(b); const T = `${b.home}/.care-trash/20270101T000000000Z-thing`; b.put(`${T}/disk.img`, MB); docker(b);
  const job = await b.job('empty-trash'); console.log('trash', job.end, job.lines.at(-1).say, 'still there:', b.there(`${T}/disk.img`)); assert.equal(b.there(`${T}/disk.img`), false);
});
