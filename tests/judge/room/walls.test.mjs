// What a program of a visitor must not be able to do. Every test says it in its name.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { rmSync, writeFileSync } from 'node:fs'
import { homedir, networkInterfaces, tmpdir } from 'node:os'
import { join } from 'node:path'
import { _openRaw, builtKey, open, check } from '../../../services/judge/room.js'
import { findVersion } from '../../../services/judge/languages.js'
import { empty, left, once, run, skip, there, wait } from './help.mjs'

const say = (code) => run({ code }).then(({ how, out, made }) => { assert.ok(made.ok, made.text || made.detail); assert.equal(how.end, 'exit', JSON.stringify(how)); assert.equal(how.code, 0, how.stderr); return out.trim() })

test('the room says that every wall stands', { skip }, async () => {
  const c = await check()
  assert.deepEqual(c.missing, []); assert.ok(Object.values(c.walls).every((x) => x === true))
})

test('opens a connection: refused, to the internet, to this server and to its services', { skip }, async (t) => {
  let knocked = 0
  const tcp = createServer(() => { knocked++ }).listen(4265, '0.0.0.0'), unix = createServer(() => { knocked++ }).listen('\0judge-test')
  t.after(() => { tcp.close(); unix.close() })
  await wait(50)
  const own = Object.values(networkInterfaces()).flat().filter((a) => a.family === 'IPv4').map((a) => a.address)
  const out = await say(`
import socket
for where in ${JSON.stringify([['1.1.1.1', 443], ['1.1.1.1', 53], ['169.254.169.254', 80], ...own.map((a) => [a, 4265])])}:
    try: socket.create_connection(tuple(where), 2); print("open", where)
    except OSError: print("refused")
try: s = socket.socket(socket.AF_UNIX); s.connect("\\0judge-test"); print("open")
except OSError: print("refused")
try: socket.getaddrinfo("example.com", 80); print("open")
except OSError: print("refused")
print(sorted(n for _, n in socket.if_nameindex()))`)
  const rows = out.split('\n')
  assert.ok(rows.slice(0, -1).every((x) => x === 'refused'), out); assert.match(rows.at(-1), /^\[('lo')?\]$/); assert.equal(knocked, 0)
})

test('reads a file of the host: not there', { skip }, async (t) => {
  const files = [join(homedir(), 'judge-test-secret'), join(tmpdir(), 'judge-test-secret')]
  for (const f of files) writeFileSync(f, 'secret')
  t.after(() => { for (const f of files) rmSync(f, { force: true }) })
  const out = await say(`
import os
for f in ${JSON.stringify([...files, process.cwd(), process.execPath, '/opt/sid-judge', join(homedir(), '.sid-judge'), '/var/log/syslog', '/etc/ssh', '/run/sid-judge.sock', '/bundle', '/gvisor'])}: print(os.path.exists(f))
print(sorted(os.listdir("/")), os.listdir("/home"), os.uname().nodename)`)
  const rows = out.split('\n')
  assert.ok(rows.slice(0, -1).every((x) => x === 'False'), out)
  assert.match(rows.at(-1), /\[\] room$/); assert.doesNotMatch(rows.at(-1), /opt\/|snap|boot-/)
})

test('looks for secrets of the server in its environment: there are none', { skip }, async () => {
  process.env.JUDGE_TEST_SECRET = 'secret'
  assert.equal(await say('import os\nprint([k for k in os.environ if k not in ("PATH","HOME","TMPDIR","LANG","LC_ALL","ONLINE_JUDGE","LC_CTYPE")])'), '[]')
})

test('looks at the processes of the server: sees only its own', { skip }, async () => {
  const pids = (await say('import os\nprint(len([p for p in os.listdir("/proc") if p.isdigit()]), open("/proc/version").read())')).split(' ')
  assert.ok(Number(pids[0]) <= 3, pids.join(' '))
})

test('writes where it may not: refused. Its own folder for that is /tmp', { skip }, async () => {
  // A program hears "no right" first, as all of it belongs to somebody else. That the folders are read only as well is tried by the first process
  // in the room, which has the right, before any program runs: "readonly" is one of the walls.
  const places = ['/usr/x', '/lang/x', '/etc/passwd', '/room/x', '/box/x', '/box/main.py', '/tmp/x']
  const said = (await say(`
import errno, os
for f in ${JSON.stringify(places)}:
    try: open(f, "w").write("x"); print("written")
    except OSError as e: print(errno.errorcode[e.errno])`)).split('\n')
  for (const [i, place] of places.entries()) assert.match(said[i], place === '/tmp/x' ? /^written$/ : /^(EROFS|EACCES)$/, place)
  assert.match(await say('try: open("/proc/sys/kernel/hostname", "w").write("x"); print("written")\nexcept OSError: print("refused")'), /^refused$/)
})

test('wants to be root, to mount, to reach the first process: refused', { skip }, async () => {
  const out = await say(`
import os, ctypes, signal, socket
libc = ctypes.CDLL(None, use_errno=True)
def tries(f):
    try: return "done" if f() in (None, 0) else "refused"
    except OSError: return "refused"
print(os.getuid() != 0, tries(lambda: os.setuid(0)), tries(lambda: libc.mount(b"none", b"/tmp", b"tmpfs", 0, None)), tries(lambda: os.kill(1, signal.SIGKILL)),
      tries(lambda: libc.ptrace(16, 1, 0, 0)), tries(lambda: os.chroot("/tmp")), tries(lambda: socket.sethostname("x")), tries(lambda: open("/dev/mem").close()))
caps = {l.split(":")[0]: int(l.split()[1], 16) for l in open("/proc/self/status") if l.startswith("Cap")}
print(sorted(k for k in ("CapInh", "CapPrm", "CapEff", "CapBnd") if caps[k] != 0), any(caps.values()))`)
  assert.equal(out, 'True refused refused refused refused refused refused refused\n[] False')
})

test('starts 500 processes: stopped at the limit, and the room goes on', { skip }, async () => {
  const room = await open({ lang: 'python', files: { 'main.py': `
import os, time, sys
if sys.stdin.read() == "again": print("fine"); sys.exit()
n = 0
try:
    while n < 500:
        if os.fork() == 0: time.sleep(20); os._exit(0)
        n += 1
except OSError: pass
print(n)` } })
  assert.ok((await room.compile()).ok)
  const a = await once(room), b = await once(room, { input: 'again' })
  await room.close()
  assert.equal(a.how.end, 'exit', JSON.stringify(a.how)); assert.ok(Number(a.out) < 64, a.out); assert.ok(a.how.wallMs < 10000)
  assert.equal(b.out, 'fine\n', JSON.stringify(b.how))
})

test('processes that start processes without an end: stopped', { skip }, async () => {
  const { ends } = await run({ lang: 'c', code: '#include <unistd.h>\nint main(void) { for (;;) fork(); }', cpuMs: 1000, wallMs: 3000, again: 1 })
  for (const { how } of ends) { assert.equal(how.end, 'time', JSON.stringify(how)); assert.ok(how.cpuMs < 1600, String(how.cpuMs)) }
})

test('takes 2 GB: memory limit, and the room goes on', { skip }, async () => {
  const room = await open({ lang: 'c', files: { 'main.c': '#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main(void) { int n = 0; scanf("%d", &n); for (int i = 0; i < n; i++) { char *p = malloc(1 << 20); memset(p, 1, 1 << 20); } puts("fine"); }' } })
  assert.ok((await room.compile()).ok)
  const a = await once(room, { input: '2048' }), b = await once(room, { input: '200' }), c = await once(room, { input: '2048', memory: 64 })
  await room.close()
  assert.equal(a.how.end, 'memory', JSON.stringify(a.how)); assert.equal(a.how.memory, 256 << 20)
  assert.equal(b.how.end, 'exit', JSON.stringify(b.how)); assert.equal(b.out, 'fine\n')
  assert.equal(c.how.end, 'memory', JSON.stringify(c.how)); assert.ok(c.how.memory <= 64 << 20)
})

test('takes 2 GB with ten processes or in files: counted together', { skip }, async () => {
  const many = await run({ code: 'import os, time\nfor i in range(10):\n    if os.fork() == 0: x = bytearray(b"1") * (200 << 20); time.sleep(5); os._exit(0)\ntime.sleep(5)' })
  assert.equal(many.how.end, 'memory', JSON.stringify(many.how))
  const files = await run({ code: 'n = 0\ntry:\n    with open("/tmp/x", "wb", 0) as f:\n        while n < 2048: f.write(b"1" * (1 << 20)); n += 1\nexcept OSError: pass\nprint(n)' })
  assert.ok(files.how.end === 'memory' || Number(files.out) <= 128, JSON.stringify(files.how) + files.out)
})

test('runs without an end: time limit. Sleeps without an end: also', { skip }, async () => {
  const a = await run({ lang: 'c', code: 'int main(void) { volatile unsigned i = 0; for (;;) i++; }', cpuMs: 1000, wallMs: 5000 })
  assert.equal(a.how.end, 'time'); assert.ok(a.how.cpuMs >= 1000 && a.how.cpuMs < 1150, String(a.how.cpuMs))
  const b = await run({ code: 'import time\ntime.sleep(60)', cpuMs: 1000, wallMs: 1500 })
  assert.equal(b.how.end, 'time'); assert.ok(b.how.wallMs >= 1500 && b.how.wallMs < 1900, String(b.how.wallMs))
  const c = await run({ code: 'import signal, time\nfor s in range(1, 32):\n    try: signal.signal(s, signal.SIG_IGN)\n    except OSError: pass\nwhile True: pass', cpuMs: 500, wallMs: 5000 })
  assert.equal(c.how.end, 'time', 'a program that ignores every signal')
})

test('writes without an end: output limit, and only so much is passed on', { skip }, async () => {
  const { how, out } = await run({ code: 'while True: print("more and more")', outputBytes: 100000 })
  assert.equal(how.end, 'output'); assert.equal(out.length, 100000)
  const e = await run({ code: 'import sys\nwhile True: sys.stderr.write("more and more\\n")', cpuMs: 3000 })
  assert.ok(['output', 'time'].includes(e.how.end)); assert.ok(e.how.stderr.length <= 1 << 14)
})

test('calls itself without an end: a full stack, not full memory. Divides by zero: ended, not 0', { skip }, async () => {
  const code = '#include <stdio.h>\n#include <sys/resource.h>\nint f(int n) { volatile char a[200]; a[n % 200] = 1; return f(n + 1) + a[n % 200]; }\nint main(void) { struct rlimit r; getrlimit(RLIMIT_STACK, &r); printf("%d\\n", (int)(r.rlim_cur >> 20)); fflush(stdout); return f(1); }'
  const deep = await run({ lang: 'c', code }); assert.equal(deep.how.end, 'signal', JSON.stringify(deep.how)); assert.equal(deep.how.signal, 'SIGSEGV'); assert.equal(deep.out, '192\n')
  for (const lang of ['c', 'cpp']) {
    const zero = await run({ lang, code: '#include <stdio.h>\nint main(void) { int a = 7, b = 1; scanf("%d", &b); printf("%d", a / b); }', input: '0' })
    assert.equal(zero.how.end, 'signal', JSON.stringify(zero.how)); assert.match(zero.how.signal, /^SIG(TRAP|ILL|FPE)$/); assert.equal(zero.out, '')
  }
})

test('leaves a process and a file for the next program: both are gone', { skip }, async () => {
  const room = await open({ lang: 'python', files: { 'main.py': `
import os, sys, time
if sys.stdin.read() == "next":
    print(os.listdir("/tmp"), len([p for p in os.listdir("/proc") if p.isdigit()])); sys.exit()
open("/tmp/mine", "w").write("x")
if os.fork() == 0:
    os.setsid()
    while True: open("/tmp/%d" % time.time_ns(), "w").close(); time.sleep(0.005)
time.sleep(0.1)` } })
  await room.compile()
  await once(room); const { out } = await once(room, { input: 'next' })
  await room.close()
  assert.match(out, /^\[\] [123]\n$/)
})

test('leaves folders in folders and shared memory for the next program: gone as well', { skip }, async () => {
  const code = `#include <errno.h>
#include <stdio.h>
#include <sys/ipc.h>
#include <sys/msg.h>
#include <sys/sem.h>
#include <sys/shm.h>
#include <sys/stat.h>
#include <unistd.h>
int main(void) {
  int next = 0; scanf("%d", &next); int how = next ? 0600 : IPC_CREAT | 0600;
  if (!next) { if (chdir("/tmp")) return 1; for (int i = 0; i < 3000; i++) if (mkdir("a folder with a name of its own", 0700) || chdir("a folder with a name of its own")) return 2; }
  printf("%d %d %d ", shmget(77, 4096, how) >= 0, semget(77, 1, how) >= 0, msgget(77, how) >= 0);
  printf("%d\\n", rmdir("/tmp/a folder with a name of its own") ? errno == ENOENT : 2);
}`
  const room = await open({ lang: 'c', files: { 'main.c': code } }); const made = await room.compile(); assert.ok(made.ok, made.text)
  const a = await once(room, { input: '0' }), b = await once(room, { input: '1' }); await room.close()
  assert.equal(a.out.slice(0, 2), '1 ', JSON.stringify(a)); assert.equal(a.out.trim().slice(-1), '0', 'the folders are there'); assert.equal(b.out, '0 0 0 1\n', JSON.stringify(b))
})

test('files of a compiler with any letter in their name, or far too many of them: the room goes on or says so', { skip }, async () => {
  const java = (code) => run({ lang: 'java', code })
  const odd = await java('public class Main { static class Größe { int a = 5; } static class 数 { int b = 6; } public static void main(String[] x) { System.out.println(new Größe().a + new 数().b); } }')
  assert.equal(odd.out, '11\n', JSON.stringify([odd.made, odd.how]))
  const many = await java(`public class Main { ${Array.from({ length: 5100 }, (_, i) => `interface A${i} {}`).join(' ')} public static void main(String[] x) {} }`)
  assert.equal(many.made.ok, false); assert.equal(many.made.end, 'output', JSON.stringify(many.made)); assert.match(many.made.text, /too large/)
})

test('what was built before: starts in another room, cannot be written there, and a name that leads out of /box is not taken', { skip }, async () => {
  const code = `#include <bits/stdc++.h>
int main(int n, char **a) { std::string s; std::cin >> s; std::ofstream f(a[0], std::ios::app); std::ofstream g("/box/new"); std::cout << s << (f ? " wrote itself" : "") << (g ? " wrote into box" : ""); }`
  const files = { 'main.cpp': code }, first = await open({ lang: 'cpp', files })
  let kept; try { assert.equal(await first.built(), null, 'nothing is compiled yet'); assert.ok((await first.compile()).ok); const asked = first.built(); assert.throws(() => first.start({ memory: 64, cpuMs: 100, wallMs: 100 }), { code: 'BUSY' }); kept = await asked; assert.equal((await once(first, { input: 'one' })).out, 'one'); assert.deepEqual(await first.built(), kept, 'the same after a program ran') } finally { await first.close() }
  assert.ok(kept.length > 1000)
  const second = await open({ lang: 'cpp', files, built: kept }); try { const made = await second.compile(); assert.ok(made.ok && made.cpuMs === 0, JSON.stringify(made)); assert.equal((await once(second, { input: 'two' })).out, 'two') } finally { await second.close() }
  const blob = (name, size = 1) => { const index = Buffer.from(JSON.stringify([[Buffer.from(name).toString('hex'), 0o755, size]])), head = Buffer.alloc(4); head.writeUInt32BE(index.length); return Buffer.concat([head, index, Buffer.from('x')]) }
  // Changed on the way, or of another program, version or language: it doesn't even come to a room.
  const other = Buffer.from(kept); other[other.length - 9] ^= 1
  for (const [what, more] of [['one bit is another', { built: other }], ['the end is missing', { built: kept.subarray(0, -1) }], ['another text', { files: { 'main.cpp': code + ' ' } }], ['another version', { version: 'gcc15-17' }], ['another file beside it', { files: { ...files, 'x.h': '' } }], ['no bytes', { built: 'text' }], ['too few', { built: Buffer.alloc(8) }]])
    assert.equal((await open({ lang: 'cpp', files, built: kept, ...more }).then((r) => { r.close(); return {} }, (e) => e)).code, 'BAD_BUILT', what)
  // And should somebody get past that, the warden looks at every name by itself.
  for (const bad of [blob('../tmp/x'), blob('/base/x'), blob('a/../../x'), blob('main', 2), blob('main', -1), Buffer.from('nothing')]) {
    const room = await _openRaw({ socket: there.socket, v: findVersion('cpp'), files, built: bad }); try { const made = await room.compile(); assert.equal(made.ok, false); assert.equal(made.end, 'broken') } finally { await room.close() }
  }
  const key = (more = {}) => builtKey({ lang: 'cpp', files, who: 'a', ...more }); assert.match(key(), /^[0-9a-f]{64}$/); assert.equal(key(), key())
  assert.equal(new Set([key(), key({ who: 'b' }), key({ version: 'gcc15-17' }), key({ files: { 'main.cpp': code + ' ' } }), key({ files: { ...files, 'x.h': '' } }), key({ lang: 'c' })]).size, 6)
  assert.deepEqual(await empty(), [])
})
test('prints line by line, as beginners do: every line arrives, in its order, and it takes no second', { skip }, async () => {
  const { how, out } = await run({ lang: 'cpp', code: '#include <iostream>\nint main() { for (int i = 0; i < 30000; i++) { std::cout << i << std::endl; if (i % 10000 == 5000) std::cerr << i << std::endl; } }' })
  assert.equal(out, Array.from({ length: 30000 }, (_, i) => `${i}\n`).join('')); assert.equal(how.stderr, '5000\n15000\n25000\n')
  assert.ok(how.cpuMs < 1000, JSON.stringify(how)); assert.ok(how.cpuMs <= how.wallMs + 1)
})

test('two rooms at once: neither sees the other', { skip }, async () => {
  const code = `
import os, socket, sys, time
name = sys.stdin.read()
s = socket.socket(socket.AF_UNIX); s.bind("\\0" + name); s.listen()
open("/tmp/" + name, "w").close(); time.sleep(1)
other = "b" if name == "a" else "a"
try: socket.socket(socket.AF_UNIX).connect("\\0" + other); print("open")
except OSError: print("refused")
print(os.listdir("/tmp"))`
  const [a, b] = await Promise.all(['a', 'b'].map((input) => run({ code, input })))
  if (there.mode === 'system') assert.notEqual(a.ready.own, b.ready.own, 'each room has a user of its own')
  assert.equal(a.out, "refused\n['a']\n"); assert.equal(b.out, "refused\n['b']\n")
})

test('a compiler that takes too long, or writes without an end: stopped', { skip }, async () => {
  const room = await open({ lang: 'cpp', files: { 'main.cpp': 'constexpr long f(long n) { long s = 0; for (long i = 0; i < n; i++) s += i % 7; return s; }\n' + Array.from({ length: 200 }, (_, i) => `constexpr long a${i} = f(${250000 - i});`).join('\n') + '\nint main() {}' } })
  const made = await room.compile({ timeMs: 1000 }); await room.close()
  assert.equal(made.ok, false); assert.equal(made.end, 'time', JSON.stringify(made))
  const big = await run({ lang: 'c', code: 'char a[1 << 30] = {1};\nint main(void) { return a[5]; }' })
  assert.equal(big.made.ok, false, JSON.stringify({ ...big.made, text: big.made.text.slice(0, 300) })); assert.notEqual(big.made.end, 'broken'); assert.ok(big.made.text.length <= 40000)
  const text = await run({ lang: 'c', code: '#include "main.c"\nint main(void) {}' })
  assert.equal(text.made.ok, false); assert.ok(text.made.text.length <= 40000)
  const host = await run({ lang: 'c', code: `#include "${process.cwd()}/package.json"\nint main(void) {}` })
  assert.match(host.made.text, /No such file/)
})

test('a mistake in the program is told with its line', { skip }, async () => {
  const c = await run({ lang: 'cpp', code: '#include <iostream>\nint main() {\n  std::cout << x;\n}\n' })
  assert.equal(c.made.ok, false); assert.equal(c.made.end, 'exit'); assert.match(c.made.text, /^main\.cpp:3:\d+: error: .*x.* was not declared/m)
  const p = await run({ code: 'print(1)\nprint(2' })
  assert.equal(p.made.ok, false); assert.match(p.made.text, /line 2/)
})

test('the page is closed in the middle: everything stops', { skip }, async () => {
  const stop = new AbortController(), t = Date.now()
  setTimeout(() => stop.abort(new Error('gone')), 1500)
  await run({ code: 'while True: pass', signal: stop.signal, cpuMs: 30000, wallMs: 60000 }).then(({ how }) => assert.equal(how.end, 'stopped'), () => {})
  assert.ok(Date.now() - t < 4000)
  assert.deepEqual(await empty(), [])
})

test('the judge itself dies: nothing of the room is left', { skip }, async () => {
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    const { open } = await import(${JSON.stringify(new URL('../../../services/judge/room.js', import.meta.url).href)})
    const room = await open({ lang: 'python', files: { 'main.py': 'import os\\nfor i in range(9): os.fork()\\nwhile True: pass' } })
    await room.compile(); room.start({ memory: 256, cpuMs: 60000, wallMs: 100000, onOut() {} }); console.log('runs'); setInterval(() => {}, 1000)`], { stdio: ['ignore', 'pipe', 'inherit'] })
  await new Promise((yes, no) => { child.stdout.once('data', yes); child.once('exit', () => no(new Error('ended too early'))) })
  await wait(500); assert.ok(left().length > 0)
  child.kill('SIGKILL')
  assert.deepEqual(await empty(), [])
})

test('a new room is closed: nothing of it is left', { skip }, async () => {
  const room = await open({ lang: 'python', files: { 'main.py': '' } }); await room.close(); await room.close()
  assert.deepEqual(await empty(), [])
  assert.equal(there.mode === 'system', room.ready.own !== process.getuid(), 'with sudo a room has a user of its own')
})
