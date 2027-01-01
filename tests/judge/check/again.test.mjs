// A second, independent version of what the room's own tests have not shown yet: nobody becomes root or reaches the first process, a compiler is
// stopped, every namespace is its own, and a room opens right after another one was ended by force.
// It ends processes of rooms and changes the warden, so it is only for a computer that is thrown away afterwards (JUDGE_TEST_BREAK=1).
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { open } from '../../../services/judge/room.js'
import { once, skip, there, wait } from '../room/help.mjs'

const no = skip || (process.env.JUDGE_TEST_BREAK ? false : 'ends rooms by force, so only on a computer for tests')
const system = there.mode === 'system', home = process.env.JUDGE_HOME || (system ? '/opt/sid-judge' : join(homedir(), '.sid-judge'))
const command = (word, args) => execFileSync(system ? 'sudo' : word, system ? ['-n', word, ...args] : args, { encoding: 'utf8' })

/** Every process in the group of the rooms, as the kernel keeps it. Names don't matter here. */
function inside() {
  const files = spawnSync('find', ['/sys/fs/cgroup', '-path', '*sidjudge.slice*', '-name', 'cgroup.procs'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean)
  return files.flatMap((f) => { try { return readFileSync(f, 'utf8').split('\n').filter(Boolean) } catch { return [] } })
}
async function gone(ms = 6000) { const until = Date.now() + ms; while (inside().length && Date.now() < until) await wait(25); return inside() }
const pids = (what) => { const all = new Set(inside()); return execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' }).split('\n').map((x) => x.trim().match(/^(\d+) (.*)$/)).filter((m) => m && all.has(m[1]) && what.test(m[2])).map((m) => m[1]) }

// ── root, mounting, the first process ───────────────────────────────────────

const REACH = `#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <grp.h>
#include <sched.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/mount.h>
#include <sys/ptrace.h>
#include <sys/stat.h>
#include <sys/uio.h>
#include <sys/wait.h>
#include <unistd.h>
static void say(const char *what, long r) { printf("%s=%s\\n", what, r < 0 ? strerrorname_np(errno) : "done"); fflush(stdout); }
static void folders(const char *when) { const char *f[] = { "/usr/x", "/lang/x", "/room/x", "/box/x" }; for (int i = 0; i < 4; i++) { char n[60]; snprintf(n, sizeof n, "%s write %s", when, f[i]); say(n, open(f[i], O_WRONLY | O_CREAT, 0600)); } }
static void first(const char *when) {
  char n[60], b[8]; struct iovec to = { b, 8 }, from = { (void *)0x400000, 8 };
  snprintf(n, sizeof n, "%s end", when); say(n, kill(1, SIGKILL));
  snprintf(n, sizeof n, "%s halt", when); say(n, kill(1, SIGSTOP));
  snprintf(n, sizeof n, "%s follow", when); say(n, ptrace(PTRACE_ATTACH, 1, 0, 0));
  snprintf(n, sizeof n, "%s read", when); say(n, process_vm_readv(1, &to, 1, &from, 1, 0));
  snprintf(n, sizeof n, "%s memory", when); say(n, open("/proc/1/mem", O_RDWR));
}
int main(void) {
  gid_t g = 0;
  say("may signal itself", kill(getpid(), 0)); say("may stay itself", setuid(getuid())); say("may make a folder", mkdir("/tmp/mine", 0700));
  say("root setuid", setuid(0)); say("root seteuid", seteuid(0)); say("root setresuid", setresuid(0, 0, 0)); say("root setgid", setgid(0)); say("root setgroups", setgroups(1, &g));
  say("mount new", mount("none", "/tmp", "tmpfs", 0, 0)); say("mount over", mount("/tmp", "/box", 0, MS_BIND, 0)); say("mount again", mount(0, "/lang", 0, MS_REMOUNT | MS_BIND, 0));
  say("mount away", umount2("/box", MNT_DETACH)); say("mount root", chroot("/tmp")); say("name", sethostname("x", 1));
  first("first"); folders("plain");
  // Namespaces of its own are its own affair, as long as they give it nothing of the room.
  fflush(stdout);
  if (!fork()) { printf("own namespaces: %s\\n", unshare(CLONE_NEWUSER | CLONE_NEWNS) ? strerrorname_np(errno) : "done"); fflush(stdout); if (mount(0, "/lang", 0, MS_REMOUNT | MS_BIND, 0)) {} first("apart"); folders("apart"); _exit(0); }
  wait(0);
  kill(-1, SIGKILL);
  char row[200]; FILE *s = fopen("/proc/self/status", "r"); while (fgets(row, sizeof row, s)) if (!strncmp(row, "Cap", 3) || !strncmp(row, "Uid", 3) || !strncmp(row, "NoNew", 5)) fputs(row, stdout);
  puts("end=reached");
}`

test('wants to be root, to mount, to rename the room, to end or read its first process: nothing of it works, and the room goes on', { skip: no }, async () => {
  const room = await open({ lang: 'c', files: { 'main.c': REACH } })
  try {
    const made = await room.compile(); assert.ok(made.ok, made.text || made.detail)
    for (const turn of [1, 2]) {
      const { how, out } = await once(room); if (turn === 1) console.log('  ' + out.trim().replace(/\s*\n/g, ' · ').replaceAll('\t', ' '))
      assert.equal(how.end, 'exit', JSON.stringify(how)); assert.match(out, /\nend=reached\n$/)
      const rows = out.split('\n').map((x) => x.match(/^([a-z /]+)=(.+)$/)?.slice(1)).filter(Boolean), may = rows.filter(([k]) => k.startsWith('may ')), not = rows.filter(([k]) => !/^may |^end$/.test(k))
      // What is allowed goes the same way through the same function: so "refused" means refused.
      assert.deepEqual(may.map(([, v]) => v), ['done', 'done', 'done']); assert.equal(not.length, 11 + 2 * 9)
      // An error about an address would mean that somebody had already said yes.
      for (const [what, got] of not) assert.match(got, /^(EPERM|EACCES|EROFS|ENOSYS)$/, `${what}: ${got}`)
      assert.match(out, /^Uid:\s+1001\s+1001\s+1001\s+1001$/m); assert.match(out, /^NoNewPrivs:\s+1$/m)
      for (const cap of ['CapInh', 'CapPrm', 'CapEff', 'CapAmb']) assert.match(out, new RegExp(`^${cap}:\\s+0+$`, 'm'), cap)
    }
  } finally { await room.close() }
})

// ── the compiler ────────────────────────────────────────────────────────────

async function compiled(code, limits) {
  const room = await open({ lang: 'c', files: { 'main.c': code } }), t = Date.now()
  try {
    const made = await room.compile(limits), ms = Date.now() - t, after = await room.start({ memory: 64, cpuMs: 1000, wallMs: 2000 }).done
    console.log(`  ${made.end} ${made.code ?? made.signal ?? ''}, ${made.cpuMs} ms of processor, ${ms} ms by the clock, ${Math.round(made.memory / 1048576)} MB, ${made.text.length} letters`)
    assert.equal(made.ok, false); assert.notEqual(made.end, 'broken', made.detail); assert.equal(after.end, 'broken', 'a program that was not compiled does not run')
    return { ...made, clock: ms }
  } finally { await room.close() }
}
// It takes itself in twice, forty levels deep.
const ENDLESS = '#if __INCLUDE_LEVEL__ < 40\n#include "main.c"\n#include "main.c"\n#endif\n'

test('a compiler that never comes to an end: stopped at its time', { skip: no }, async () => {
  const quick = await compiled(ENDLESS, { timeMs: 1000 }); assert.equal(quick.end, 'time'); assert.ok(quick.cpuMs < 2500, String(quick.cpuMs)); assert.ok(quick.clock < 6000, String(quick.clock))
  const usual = await compiled(ENDLESS); assert.match(usual.end, /^(time|memory)$/); assert.ok(usual.clock < 60000, String(usual.clock))
  assert.deepEqual(await gone(), [])
})

test('a compiler that writes three gigabytes, or a mistake for each of 20000 lines: stopped, and only so much is told', { skip: no }, async () => {
  await compiled('__asm__(".data\\n.space 3000000000, 65\\n.text");\nint main(void) {}')
  const many = await compiled(`int main(void) {\n${Array.from({ length: 20000 }, (_, i) => `a${i};`).join('\n')}\n}`); assert.ok(many.text.length > 0 && many.text.length <= 40000)
  const room = await open({ lang: 'c', files: { 'main.c': '#include <stdio.h>\nint main(void) { puts("fine"); }' } })
  try { assert.ok((await room.compile()).ok); assert.equal((await once(room)).out, 'fine\n') } finally { await room.close() }
  assert.deepEqual(await gone(), [])
})

// ── namespaces ──────────────────────────────────────────────────────────────

const KINDS = ['user', 'net', 'pid', 'mnt', 'ipc', 'uts', 'cgroup']
const spaces = (pid) => { const rows = command('readlink', KINDS.map((k) => `/proc/${pid}/ns/${k}`)).trim().split('\n'); assert.equal(rows.length, KINDS.length); return Object.fromEntries(KINDS.map((k, i) => [k, rows[i]])) }

test('looked at from outside, without asking the room: every namespace of gVisor is its own, in two rooms as well', { skip: no }, async () => {
  assert.deepEqual(await gone(), [])
  const rooms = await Promise.all([1, 2].map(() => open({ lang: 'python', files: { 'main.py': '' } })))
  try {
    const me = spaces(process.pid), wardens = pids(/bin\/warden\.py/).map(spaces), boxes = pids(/^runsc-sandbox/).map(spaces)
    assert.equal(wardens.length, 2); assert.ok(boxes.length >= 2, String(boxes.length))
    for (const box of boxes) for (const k of KINDS) for (const other of [me, ...wardens]) assert.notEqual(box[k], other[k], k)
    for (const k of KINDS) assert.equal(new Set(boxes.map((b) => b[k])).size, 2, `two rooms, one ${k} namespace`)
    for (const w of wardens) for (const k of ['net', 'mnt']) assert.notEqual(w[k], me[k], `the service has the ${k} namespace of the server`)
  } finally { for (const r of rooms) await r.close() }
})

for (const kind of KINDS.filter((k) => k !== 'user' && k !== 'mnt')) test(`without a ${kind} namespace of its own: no room opens, and that is the reason`, { skip: no }, async () => {
  const file = join(home, 'bin/warden.py'), text = readFileSync(file, 'utf8'), option = new RegExp(`'--unshare-${kind}',\\s*`, 'g')
  assert.equal(text.match(option)?.length, 1, 'the call in the warden has changed, this test has to follow')
  await open({ lang: 'python', files: { 'main.py': '' } }).then((r) => r.close())
  writeFileSync(file, text.replace(option, ''))
  try {
    const e = await open({ lang: 'python', files: { 'main.py': '' } }).then((r) => r.close().then(() => null), (x) => x)
    assert.ok(e, 'a room opened'); assert.equal(e.code, 'NO_ROOM'); assert.match(String(e.detail), /a wall is missing: [a-z, ]*\bapart\b/)
  } finally { writeFileSync(file, text) }
})

// ── a room right after one that was ended by force ──────────────────────────

const BUSY = `
import os, time
open("/tmp/left", "w").write("x" * 1000000)
for i in range(5):
    if os.fork() == 0: time.sleep(600)
held = bytearray(150 << 20)
for i in range(0, len(held), 4096): held[i] = 1
print("busy", flush=True)
while True: pass`
const FRESH = 'import os\nprint(os.listdir("/tmp"), len([p for p in os.listdir("/proc") if p.isdigit()]), flush=True)\nheld = bytearray(150 << 20)\nprint("fine")'
const BUSY_ROOM = `const { open } = await import(${JSON.stringify(new URL('../../../services/judge/room.js', import.meta.url).href)})
const room = await open({ lang: 'python', files: { 'main.py': ${JSON.stringify(BUSY)} } }); await room.compile()
room.start({ memory: 400, cpuMs: 60000, wallMs: 100000, onOut: () => console.log('busy') }); setInterval(() => {}, 1000)`

/** A room with a program at work. end() says how that program ended. */
async function busy() {
  const room = await open({ lang: 'python', files: { 'main.py': BUSY } }); assert.ok((await room.compile()).ok)
  let proc; await new Promise((yes, fail) => { proc = room.start({ memory: 400, cpuMs: 60000, wallMs: 100000, onOut: yes }); proc.done.then((how) => fail(new Error(`ended too early: ${JSON.stringify(how)}`))) })
  return { end: async () => { const how = await proc.done; await room.close(); return how } }
}
async function fresh(after) {
  const t = Date.now(), room = await open({ lang: 'python', files: { 'main.py': FRESH } }), opened = Date.now() - t
  try { assert.ok((await room.compile()).ok); const { how, out } = await once(room); assert.match(out, /^\[\] [23]\nfine\n$/, `${after}: ${JSON.stringify(how)}`) } finally { await room.close() }
  return opened
}

for (const [name, what] of [['gVisor', /^runsc-sandbox/], ['bubblewrap', /bwrap --unshare/], ['the warden', /bin\/warden\.py/]]) test(`${name} is ended by force while a program runs: that program is "broken", and the next room opens at once and is empty`, { skip: no }, async () => {
  assert.deepEqual(await gone(), [])
  const old = await busy(), all = pids(what); assert.ok(all.length)
  command('kill', ['-9', ...all])
  const opened = await fresh(name), how = await old.end(); console.log(`  the next one opened after ${opened} ms, the old one: ${how.end}`)
  assert.equal(how.end, 'broken', JSON.stringify(how)); assert.deepEqual(await gone(), [])
})

test('the judge is ended by force while a program runs: the next room opens at once and is empty', { skip: no }, async () => {
  assert.deepEqual(await gone(), [])
  const child = spawn(process.execPath, ['--input-type=module', '-e', BUSY_ROOM], { stdio: ['ignore', 'pipe', 'inherit'] })
  await new Promise((yes, fail) => { child.stdout.once('data', yes); child.once('exit', () => fail(new Error('ended too early'))) })
  child.kill('SIGKILL'); console.log(`  the next one opened after ${await fresh('the judge')} ms`)
  assert.deepEqual(await gone(), [])
})

test('eight rooms one after the other, each ended by force and the next one opened without a pause: every one opens', { skip: no }, async () => {
  const ms = [], ends = []
  for (let i = 0; i < 8; i++) { const old = await busy(), before = new Set(pids(/^runsc-sandbox/)); command('kill', ['-9', ...before]); ms.push(await fresh(`number ${i + 1}`)); ends.push(old.end()) }
  console.log(`  opened after ${ms.join(', ')} ms`); assert.deepEqual((await Promise.all(ends)).map((x) => x.end), Array(8).fill('broken')); assert.deepEqual(await gone(), [])
})
