// A second look at the room with the eyes of a visitor, by somebody who did not build it. Every test says in its name what must not work.
import test from 'node:test'
import assert from 'node:assert/strict'
import { homedir, hostname, release } from 'node:os'
import { open } from '../../../services/judge/room.js'
import { once, run, skip, there } from '../room/help.mjs'

const say = (code) => run({ code }).then(({ how, out, made }) => { assert.ok(made.ok, made.text || made.detail); assert.equal(how.end, 'exit', JSON.stringify(how)); assert.equal(how.code, 0, how.stderr); return out.trim() })

test('finds a place that all rooms share and that can be written: there is none', { skip }, async () => {
  const rows = (await say('print(open("/proc/self/mounts").read())')).split('\n').map((x) => x.split(' '))
  const at = Object.fromEntries(rows.map(([, where, type, options]) => [where, { type, ro: options.split(',').includes('ro') }])); console.log('  ' + JSON.stringify(at))
  for (const where of ['/', '/lang', '/room']) assert.equal(at[where]?.ro, true, `${where} is not mounted read only`)
  // What can be written is this sandbox's own memory.
  for (const [where, { type, ro }] of Object.entries(at)) if (!ro) assert.match(type, /^(tmpfs|proc|sysfs|dev|devtmpfs|devpts|mqueue)$/, where)
})

test('looks for the name of the server, its kernel and its folders: not to be found', { skip }, async () => {
  const names = [hostname(), homedir(), release(), '/opt/sid-judge', '.sid-judge']
  const out = await say(`
import os
names, found, looked = ${JSON.stringify(names)}, [], 0
places = [os.path.join("/proc", f) for f in os.listdir("/proc") if not f.isdigit()]
for p in ("self", "1", "sys/kernel", "net", "self/net"):
    try: places += [os.path.join("/proc", p, f) for f in os.listdir("/proc/" + p)]
    except OSError: pass
for d, _, files in os.walk("/sys"): places += [os.path.join(d, f) for f in files]
places += ["/etc/hostname", "/etc/hosts", "/etc/resolv.conf", "/etc/passwd"]
for f in places:
    if not os.path.isfile(f) or f.endswith(("/kmsg", "/mem")): continue
    try:
        fd = os.open(f, os.O_RDONLY | os.O_NONBLOCK); text = os.read(fd, 1 << 18).decode("utf8", "replace"); os.close(fd); looked += 1
    except OSError: continue
    found += [[f, n] for n in names if n in text]
print(looked, found, os.uname().nodename, os.uname().release)`)
  console.log('  ' + out); assert.match(out, /^[1-9]\d* \[\] room /); assert.ok(!out.includes(release()))
})

test('reads what the first process holds, its memory and its lines to the outside: refused', { skip }, async () => {
  assert.equal(await say(`
import os
def tries(f):
    try: f(); return "done"
    except OSError: return "refused"
print(tries(lambda: os.listdir("/proc/1/fd")), tries(lambda: open("/proc/1/mem", "rb").read(1)), tries(lambda: open("/proc/1/environ").read()), tries(lambda: open("/proc/1/fd/4", "wb")), tries(lambda: os.listdir("/proc/1/cwd")))
print(sorted(os.listdir("/proc/self/fd"))[:3], len(os.listdir("/proc/self/fd")) <= 4, [l.split()[1] for l in open("/proc/self/status") if l.startswith("NoNewPrivs")])`),
  "refused refused refused refused refused\n['0', '1', '2'] True ['1']")
})

test('leaves a very deep folder and shared memory for the next program: both are gone', { skip }, async () => {
  const room = await open({ lang: 'python', files: { 'main.py': `
import os, sys, ctypes
libc = ctypes.CDLL(None, use_errno=True)
if sys.stdin.read() == "next":
    print(len(os.listdir("/tmp")), "gone" if libc.shmget(4711, 4096, 0) < 0 else "there"); sys.exit()
made = libc.shmget(4711, 4096, 0o1666)
os.chdir("/tmp")
for i in range(12): os.mkdir("d" * 200); os.chdir("d" * 200)
open("mine", "w").close()
print(made >= 0)` } })
  try {
    assert.ok((await room.compile()).ok)
    const a = await once(room), b = await once(room, { input: 'next' })
    assert.equal(a.out, 'True\n', JSON.stringify(a.how)); assert.equal(b.out, '0 gone\n', JSON.stringify(b.how))
  } finally { await room.close() }
})

test('a program with an odd name in it: a result like any other, never "the room broke"', { skip: skip || (there.languages?.java ? false : 'Java is not installed') }, async () => {
  const main = (more, call) => `${more}\npublic class Main { public static void main(String[] a) { System.out.println(${call}); } }`
  const long = (n) => Array.from({ length: n }, (_, i) => String.fromCharCode(97 + i).repeat(90)).join('.')
  for (const [name, code] of [
    ['a letter of another language', main('class Größe { static int it() { return 1; } }', 'Größe.it()')],
    ...[3, 4, 6].map((n) => [`a package with ${n * 91} letters`, `package ${long(n)};\npublic class Main { public static void main(String[] a) { System.out.println(1); } }`]),
    ['2100 classes', main(Array.from({ length: 2100 }, (_, i) => `class C${i} {}`).join('\n'), '1')],
  ]) {
    const { made, how } = await run({ lang: 'java', code }); console.log(`  ${name}: compiled ${made.ok} (${made.end}), ran ${how?.end ?? 'not'} ${made.detail ?? how?.detail ?? ''}`)
    assert.notEqual(made.end, 'broken', name); assert.notEqual(how?.end, 'broken', name)
  }
})

test('the look at the grammar runs something of the visitor: it does not', { skip }, async () => {
  const room = await open({ lang: 'python', files: { 'main.py': 'print(1)', 'glob.py': 'print("ran")\ndef glob(x): return []', 'traceback.py': 'print("ran")' } })
  try { const made = await room.compile(); assert.doesNotMatch(made.text, /ran/) } finally { await room.close() }
})

test('two rooms at the same moment belong to two users', { skip: skip || (there.mode === 'system' ? false : 'without sudo all rooms belong to one user') }, async () => {
  const both = await Promise.all([1, 2].map(() => open({ lang: 'python', files: { 'main.py': '' } })))
  try { assert.notEqual(both[0].ready.own, both[1].ready.own); for (const r of both) assert.ok(r.ready.own >= 61184 && r.ready.own <= 65519, String(r.ready.own)) } finally { for (const r of both) await r.close() }
})
