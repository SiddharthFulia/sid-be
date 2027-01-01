// The edges of the newest room. The first process inside has more rights than before: a visitor's program must have none of them. The names of files a
// compiler leaves go over the line: none of them may lead out of /box or end anything. And a room that is set to measuring is not for visitors.
// Some of it changes the room, so it is only for a computer that is thrown away afterwards (JUDGE_TEST_BREAK=1).
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { findVersion } from '../../../services/judge/languages.js'
import { _openRaw, open, state } from '../../../services/judge/room.js'
import { empty, once, run, skip, there, wait } from '../room/help.mjs'

const no = skip || (process.env.JUDGE_TEST_BREAK ? false : 'changes the room, so only on a computer for tests')
const home = process.env.JUDGE_HOME || (there.mode === 'system' ? '/opt/sid-judge' : join(homedir(), '.sid-judge'))
const PY = findVersion('python').compile[0], GCC = '/usr/bin/aarch64-linux-gnu-gcc-15'

/** A room with a compiler of my own, a small script, so that it can leave what no real one does. It goes through the same walls as every other one. */
const own = (lang, script, argv, files) => _openRaw({ socket: there.socket, v: { ...findVersion(lang), compile: [PY, '-I', '-B', '-c', script], run: () => argv }, files })

// ── rights ──────────────────────────────────────────────────────────────────

const RIGHTS = `#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <linux/capability.h>
#include <sched.h>
#include <stdio.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <sys/wait.h>
#include <unistd.h>
static void say(const char *what, long r) { printf("%s=%s\\n", what, r < 0 ? strerrorname_np(errno) : "done"); fflush(stdout); }
static void me(const char *who) {
  uid_t a, b, c; gid_t d, e, f; getresuid(&a, &b, &c); getresgid(&d, &e, &f); printf("%s ids=%d %d %d %d %d %d, %d groups\\n", who, a, b, c, d, e, f, getgroups(0, 0));
  char row[200]; FILE *s = fopen("/proc/self/status", "r"); while (fgets(row, sizeof row, s)) if (!strncmp(row, "Cap", 3) || !strncmp(row, "NoNew", 5)) printf("%s %s", who, row);
  fclose(s); fflush(stdout);
}
static void start(const char *file, const char *as) { pid_t p = fork(); if (!p) { execl(file, file, as, (char *)0); printf("%s does not start: %s\\n", as, strerrorname_np(errno)); fflush(stdout); _exit(1); } waitpid(p, 0, 0); }
static void looks(const char *what, const char *file) { struct stat s; if (stat(file, &s)) { say(what, -1); return; } printf("%s=%o of %d\\n", what, s.st_mode & 07777, (int)s.st_uid); fflush(stdout); }
int main(int n, char **v) {
  if (n > 1) { me(v[1]); return 0; }
  me("itself");
  int from = open("/proc/self/exe", O_RDONLY), to = open("/tmp/rise", O_WRONLY | O_CREAT, 0700); char b[65536]; ssize_t k; while ((k = read(from, b, sizeof b)) > 0) if (write(to, b, k) != k) return 3;
  close(to);
  say("gives it to root", chown("/tmp/rise", 0, 0)); if (chmod("/tmp/rise", 06755)) return 4;
  looks("its own file", "/tmp/rise"); start("/tmp/rise", "raised");
  looks("the compiled file", "/box/main"); start("/box/main", "compiled");
  struct __user_cap_header_struct h = { _LINUX_CAPABILITY_VERSION_3, 0 }; struct __user_cap_data_struct d[2] = { { 1u << CAP_SETUID, 1u << CAP_SETUID, 0 }, { 0, 0, 0 } };
  say("takes a right", syscall(SYS_capset, &h, d)); say("keeps a right", prctl(PR_CAP_AMBIENT, PR_CAP_AMBIENT_RAISE, CAP_SYS_ADMIN, 0, 0)); say("a namespace like the first process", unshare(CLONE_NEWIPC));
  puts("end=reached"); return 0;
}`
// As a real one, and then it sets the two bits with which a file runs as its owner. The room gives all files of /box to root afterwards.
const RAISING = `import os, subprocess\nsubprocess.run(["${GCC}", "-O2", "-static", "-w", "main.c", "-o", "main"], check=True)\nos.chmod("main", 0o6755)`

async function rights() {
  const room = await own('c', RAISING, ['/box/main'], { 'main.c': RIGHTS })
  try {
    const made = await room.compile(); assert.ok(made.ok, made.text || made.detail)
    const { how, out } = await once(room); assert.equal(how.end, 'exit', JSON.stringify(how)); assert.match(out, /\nend=reached\n$/); return out
  } finally { await room.close() }
}

test('a visitor\'s program has no right of root, and gets none through a file of its own or one the compiler left', { skip }, async () => {
  const out = await rights(); console.log('  ' + out.trim().replace(/\s*\n/g, ' · ').replaceAll('\t', ' '))
  for (const who of ['itself', 'raised', 'compiled']) {
    assert.match(out, new RegExp(`^${who} ids=1001 1001 1001 1001 1001 1001, 0 groups$`, 'm')); assert.match(out, new RegExp(`^${who} NoNewPrivs:\\s+1$`, 'm'))
    for (const cap of ['CapInh', 'CapPrm', 'CapEff', 'CapAmb']) assert.match(out, new RegExp(`^${who} ${cap}:\\s+0+$`, 'm'), `${who} ${cap}`)
  }
  assert.match(out, /^gives it to root=EPERM$/m); assert.match(out, /^its own file=\d+ of 1001$/m)
  assert.match(out, /^the compiled file=755 of 0$/m, 'a file that runs as its owner now belongs to root')
  for (const what of ['takes a right', 'keeps a right', 'a namespace like the first process']) assert.match(out, new RegExp(`^${what}=EPERM$`, 'm'), what)
})

test('and no right is even left that it could ever get (CapBnd)', { skip }, async () => {
  for (const [row, got] of (await rights()).matchAll(/^\w+ CapBnd:\s+([0-9a-f]+)$/gm)) assert.match(got, /^0+$/, row)
})

test('the first process, everything /proc says about it: nothing can be written, and what it holds cannot be read', { skip }, async () => {
  const { how, out } = await run({ code: `
import json, os
def tries(f):
    try: f(); return "done"
    except OSError as e: return os.strerror(e.errno)
def one(p):
    def read():
        fd = os.open(p, os.O_RDONLY | os.O_NONBLOCK)
        try: os.read(fd, 100)
        finally: os.close(fd)
    def write(): os.close(os.open(p, os.O_WRONLY | os.O_NONBLOCK))
    if os.path.islink(p): return [tries(lambda: os.readlink(p)), "link"]
    if os.path.isdir(p): return [tries(lambda: os.listdir(p)), tries(lambda: os.close(os.open(p + "/x", os.O_WRONLY | os.O_CREAT, 0o600)))]
    return [tries(read), tries(write)]
print(json.dumps({who: {n: one("/proc/%s/%s" % (who, n)) for n in sorted(os.listdir("/proc/" + who))} for who in ("1", "1/task/1", "self")}))` })
  assert.equal(how?.end, 'exit', JSON.stringify(how)); const all = JSON.parse(out), me = all.self
  for (const n of ['environ', 'fd', 'status']) assert.equal(me[n][0], 'done', `cannot even read its own ${n}, so the rest shows nothing`)
  for (const who of ['1', '1/task/1']) {
    console.log(`  ${who} can be read: ${Object.entries(all[who]).filter(([, [r]]) => r === 'done').map(([n]) => n).join(' ')}`)
    for (const [n, [read, write]] of Object.entries(all[who])) { assert.notEqual(write, 'done', `writes ${who}/${n}`); if (/^(mem|environ|fd|fdinfo|cwd|root)$/.test(n)) assert.notEqual(read, 'done', `reads ${who}/${n}`) }
  }
})

// ── names of files ──────────────────────────────────────────────────────────

const ODD = { 'line\nbreak': '1', ' space ': '2', '\xff\xfe': '3', '...': '4', '-rf': '5', 'packed': '6', 'file 78 644 3': '7', [`${'a'.repeat(200)}/${'b'.repeat(199)}`]: '8', 'deep/er/x': '9' }
const LEAVES = `
import os, socket, stat
for name, text in ${JSON.stringify(ODD)}.items():
    name = name.encode("latin1"); os.makedirs(os.path.dirname(name) or b".", exist_ok=True); open(name, "wb").write(text.encode())
os.link("...", "twin"); open("shut", "w").write("s"); os.chmod("shut", 0); open("raised", "w").write("r"); os.chmod("raised", 0o7777)
os.symlink("/etc/passwd", "file out"); os.symlink("/tmp", "folder out"); os.symlink("../../../../..", "up"); os.symlink("/proc/1/environ", "first")
os.mkfifo("pipe"); socket.socket(socket.AF_UNIX).bind("door")
def tries(what, f):
    try: f(); print(what, "done")
    except OSError as e: print(what, "refused")
tries("device", lambda: os.mknod("device", 0o666 | stat.S_IFBLK, os.makedev(8, 0)))
tries("hard link", lambda: os.link("/etc/passwd", "hard"))
tries("out of it", lambda: open("../outside", "w"))`
const SEES = `
import json, os, stat, sys
if sys.stdin.read() == "next": sys.exit()
rows = {}
for d, folders, files in os.walk(b"/box"):
    for n in folders + files:
        p = os.path.join(d, n); s = os.lstat(p); kind = "file" if stat.S_ISREG(s.st_mode) else "folder" if stat.S_ISDIR(s.st_mode) else "link" if stat.S_ISLNK(s.st_mode) else "other"
        rows[p[5:].decode("latin1")] = [kind, oct(s.st_mode & 0o7777), s.st_uid, open(p, "rb").read(40).decode("latin1") if kind == "file" else ""]
print(json.dumps([rows, os.listdir("/tmp"), sorted(os.listdir("/"))]))`

test('files with odd names, links, pipes and devices from a compiler: only plain files go on, each in /box, also into a new sandbox', { skip }, async () => {
  const room = await own('python', LEAVES, [PY, '-B', '/box/main.py'], { 'main.py': SEES })
  try {
    const made = await room.compile(); console.log(`  the compiler: ${made.text.trim().replaceAll('\n', ' · ')}`); assert.ok(made.ok, made.text || made.detail)
    assert.match(made.text, /^device refused\nhard link refused\nout of it refused$/m)
    // A sandbox takes 24 programs, the compiler was one of them. Then the files go into a new one.
    const first = await once(room); for (let i = 0; i < 23; i++) assert.equal((await once(room, { input: 'next' })).how.end, 'exit')
    const second = await once(room); let top
    for (const [turn, { how, out }] of [['the same sandbox', first], ['a new sandbox', second]]) {
      assert.equal(how.end, 'exit', `${turn}: ${JSON.stringify(how)}`); const [rows, tmp, root] = JSON.parse(out), plain = Object.entries(rows).filter(([, [kind]]) => kind === 'file')
      assert.deepEqual(tmp, []); assert.deepEqual(root, top ??= root)
      const { 'main.py': main, ...got } = Object.fromEntries(plain.map(([n, [, , , text]]) => [n, text])); assert.ok(main); assert.deepEqual(got, { ...ODD, twin: '4', shut: 's', raised: 'r' }, turn)
      for (const [n, [, mode, uid]] of plain) { assert.equal(uid, 0, n); assert.match(mode, /^0o(644|755)$/, n) }
      assert.deepEqual(Object.entries(rows).filter(([, [kind]]) => kind === 'link'), [], turn)
      // The pipe and the socket stay where they were made. That they are gone shows that the second one is new.
      assert.deepEqual(Object.entries(rows).filter(([, [kind]]) => kind === 'other').map(([n]) => n).sort(), turn === 'a new sandbox' ? [] : ['door', 'pipe'], turn)
    }
  } finally { await room.close() }
})

test('a name that is too long, or folders without an end: the program did not compile, and nothing else ends', { skip }, async () => {
  for (const [name, script] of [
    ['401 letters', 'import os\nos.mkdir("a" * 200); open("a" * 200 + "/" + "b" * 200, "w").close()'],
    ['3000 folders in each other', 'import os\nfor i in range(3000): os.mkdir("one more folder"); os.chdir("one more folder")\nopen("x", "w").close()'],
    ['6000 files', 'for i in range(6000): open("f%d" % i, "w").close()'],
    ['120 MB', 'for i in range(4): open("g%d" % i, "wb").write(b"x" * (30 << 20))'],
  ]) {
    const room = await own('python', script, [PY, '-c', 'print(1)'], { 'main.py': '' })
    try {
      const made = await room.compile(); console.log(`  ${name}: ${made.end} ${made.code ?? ''}, ${made.text.trim().slice(-90)}`)
      assert.equal(made.ok, false, name); assert.notEqual(made.end, 'broken', `${name}: ${made.detail}`); assert.doesNotMatch(made.text, /sid-judge|\/gvisor|\/state/)
    } finally { await room.close() }
  }
  assert.equal((await run({ code: 'print("fine")' })).out, 'fine\n'); assert.deepEqual(await empty(), [])
})

// The first process is asked for the files. If it ever lied, the warden has to notice: it is asked here with answers that nobody should give.
test('a name that leads out, or a size that cannot be: the warden takes nothing of it', { skip }, () => {
  const hex = (x) => Buffer.from(x, 'latin1').toString('hex'), row = (name, size = 1) => `file ${hex(name)} 644 ${size}`
  const bad = [row('../x'), row('/etc/x'), row('a/../../x'), row('a//b'), row('a/.'), row('.'), row('..'), row(''), row('a\0b'), row('x'.repeat(401)), row('a', -5), row('a', 1e12), 'file zz 644 1', 'file 61 999 1', 'file 61 644', 'other 61 644 1', '']
  const ask = `import importlib.util as u, json, sys
s = u.spec_from_file_location("w", sys.argv[1]); w = u.module_from_spec(s); s.loader.exec_module(w)
def one(row):
    b, rows = object.__new__(w.Sandbox), [row, "packed"]
    b.order, b.line, b.take = (lambda d: None), (lambda wait: rows.pop(0)), (lambda n, wait=10: b"x" * min(n, 10))
    try: return sorted(x.decode("latin1") for x in b.pack())
    except (w.Broken, w.Leaves, ValueError) as e: return "refused"
print(json.dumps([one(x) for x in json.loads(sys.argv[2])]))`
  const got = JSON.parse(execFileSync('python3', ['-I', '-B', '-c', ask, join(home, 'bin/warden.py'), JSON.stringify([row('a b/c'), ...bad])], { encoding: 'utf8' }))
  assert.deepEqual(got[0], ['a b/c']); for (const [i, x] of bad.entries()) assert.equal(got[i + 1], 'refused', x.slice(0, 60))
})

// ── measuring ───────────────────────────────────────────────────────────────

test('the room is set to measuring: no program of a visitor runs', { skip: no }, async () => {
  const flag = join(home, 'measure'), one = () => run({ code: 'print("ran")' }).then((x) => x.out, (e) => e.code)
  assert.equal(await one(), 'ran\n')
  writeFileSync(flag, '')
  try { await wait(2200); assert.equal(await one(), 'NO_ROOM'); assert.equal(state().ok, false); await assert.rejects(open({ lang: 'python', files: { 'main.py': '' } })) } finally { rmSync(flag, { force: true }) }
  await wait(2200); assert.equal(await one(), 'ran\n')
})
