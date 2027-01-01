// The same small programs in each kind of room: what a start costs, what computing, system calls, memory and input cost.
// node rooms.mjs <folder with root/, runsc, bwrap, nsjail, work>     prints one line for each
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const H = process.argv[2], only = process.argv[3]
const input = Buffer.alloc(20_000_000, 'line of numbers 12345 67890\n')
const own = readFileSync('/proc/self/cgroup', 'utf8').trim().split(':').pop()
const cpuOf = () => { try { return Number(readFileSync(`/sys/fs/cgroup${own}/cpu.stat`, 'utf8').match(/usage_usec (\d+)/)[1]) / 1000 } catch { return NaN } }

function bundle(name, args, uid = 1000) {
  const dir = join(H, 'bundles', name); mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'config.json'), JSON.stringify({
    ociVersion: '1.0.0', hostname: 'room',
    process: { terminal: false, user: { uid, gid: uid }, args, env: ['PATH=/usr/bin:/bin'], cwd: '/', noNewPrivileges: true, capabilities: {}, rlimits: [{ type: 'RLIMIT_NOFILE', hard: 64, soft: 64 }] },
    root: { path: join(H, 'root'), readonly: true },
    mounts: [{ destination: '/proc', type: 'proc' }, { destination: '/tmp', type: 'tmpfs', options: ['size=64m'] }],
    linux: { namespaces: [{ type: 'pid' }, { type: 'network' }, { type: 'ipc' }, { type: 'uts' }, { type: 'mount' }] },
  }))
  return dir
}
let n = 0
const runsc = (args, more = [], uid) => {
  const id = 'r' + process.pid + '-' + n++
  return [join(H, 'runsc'), ['--root', join(H, 'state'), '--rootless', '--network=none', '--ignore-cgroups', '--host-settings=ignore', ...more, 'run', '--bundle', bundle('b' + args.join('-').replace(/\W/g, ''), args, uid), id]]
}
const wrapBase = ['--unshare-all', '--die-with-parent', '--new-session', '--cap-drop', 'ALL', '--clearenv', '--proc', '/proc', '--dev', '/dev']
const ROOMS = {
  none: (a) => [join(H, 'root', a[0]), a.slice(1)],
  bubblewrap: (a) => [join(H, 'bwrap'), [...wrapBase, '--ro-bind', join(H, 'root'), '/', '--proc', '/proc', '--dev', '/dev', '--tmpfs', '/tmp', ...a]],
  nsjail: (a) => [join(H, 'nsjail'), ['-Mo', '-Q', '--chroot', join(H, 'root'), '--user', '1000', '--group', '1000', '--iface_no_lo', '--rlimit_as', 'max', '--seccomp_string', 'KILL { ptrace, process_vm_readv, bpf, keyctl, add_key, request_key, io_uring_setup, perf_event_open, mount, umount2, unshare, setns } DEFAULT ALLOW', '--', ...a]],
  gvisor: (a) => runsc(a),
  'gvisor, files by a helper': (a) => runsc(a, ['--directfs=false']),
  'gvisor in bubblewrap': (a) => { const [cmd, args] = runsc(a); return [join(H, 'bwrap'), [...wrapBase, '--tmpfs', '/tmp', '--ro-bind', H, H, '--tmpfs', join(H, 'state'), cmd, ...args]] },
}
if (existsSync('/usr/bin/isolate')) ROOMS.isolate = (a) => ['bash', ['-c', `isolate --init >/dev/null && isolate --dir=/w=${H}/root/w --run --processes=10 --stderr=/dev/null -- ${a.join(' ')}; isolate --cleanup`]]

const middle = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
for (const [name, make] of Object.entries(ROOMS)) {
  if (only && !name.startsWith(only)) continue
  const go = (args, extra = {}) => {
    const [cmd, list] = make(args); const c = cpuOf(), t = performance.now()
    const r = spawnSync(cmd, list, { input: '', timeout: 60000, maxBuffer: 1e8, ...extra })
    return { ms: performance.now() - t, cpu: cpuOf() - c, code: r.status, signal: r.signal, err: String(r.stderr || r.error || '').trim() }
  }
  const first = go(['/w/work', 'nothing'])
  if (first.code !== 0) { console.log(`${name}: does not start (code ${first.code}) ${first.err.slice(0, 1500)}`); continue }
  const starts = Array.from({ length: 25 }, () => go(['/w/work', 'nothing']))
  console.log(`${name}: start ${middle(starts.map((s) => s.ms)).toFixed(0)} ms, slowest ${Math.max(...starts.map((s) => s.ms)).toFixed(0)}, processor ${middle(starts.map((s) => s.cpu)).toFixed(0)} ms`)
  for (const kind of ['compute', 'memory', 'calls', 'small', 'read']) {
    const runs = Array.from({ length: kind === 'compute' ? 8 : 4 }, () => go(['/w/work', kind], kind === 'read' ? { input } : {}))
    console.log(`   ${kind}: ${runs.at(-1).err.split('\n').pop()} | outside: processor ${runs.map((r) => r.cpu.toFixed(0)).join(' ')}`)
    if (kind === 'compute') console.log('      inside, one after the other: ' + runs.map((r) => (r.err.match(/wall ([\d.]+) cpu ([\d.]+)/) || []).slice(1).join('/')).join('  '))
  }
}
