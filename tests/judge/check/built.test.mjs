// The one thing that goes from one room into another: what a compiler made. Nobody changes it on the way, it starts for the same program and the same
// setup only, and a room that ends in the middle gives nothing. It ends rooms and changes what the setup wrote down (JUDGE_TEST_BREAK=1).
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { LANGUAGES } from '../../../services/judge/languages.js'
import { builtKey, open } from '../../../services/judge/room.js'
import { empty, once, skip, there, wait } from '../room/help.mjs'
import { inGroups } from './groups.mjs'

const no = skip || (process.env.JUDGE_TEST_BREAK ? false : 'changes the setup, so only on a computer for tests')
const system = there.mode === 'system', home = process.env.JUDGE_HOME || (system ? '/opt/sid-judge' : join(homedir(), '.sid-judge'))
const as = (word, args, input) => { const r = spawnSync(system ? 'sudo' : word, system ? ['-n', word, ...args] : args, { encoding: 'utf8', input }); assert.equal(r.status, 0, r.stderr); return r.stdout }
const filesOf = (lang, code) => ({ [LANGUAGES.find((l) => l.id === lang).file]: code })
async function opened(order, does) { const room = await open(order); try { return await does(room) } finally { await room.close() } }

// It wants to change, take away or replace everything that lies beside it, and then says how often that worked.
const WANTS = {
  c: `#include <stdio.h>
#include <stdlib.h>
#include <sys/stat.h>
#include <unistd.h>
static int made(const char *name, const char *how) { FILE *f = fopen(name, how); if (f) fclose(f); return f != 0; }
int main(int n, char **a) {
  int done = 0, may = made("/tmp/x", "w"); const char *all[] = { a[0], "/box", "/box/main.c", "/box/new" };
  for (int i = 0; i < 4; i++) { done += !chmod(all[i], 0777); done += !symlink("/tmp/x", all[i]); done += !link("/tmp/x", all[i]); if (i != 1) done += made(all[i], i == 3 ? "w" : "r+"); done += !rename(all[i], "/tmp/y"); done += !rename("/tmp/x", all[i]); done += !unlink(all[i]); }
  printf("may %d, changed %d\\n", may, done);
}`,
  python: `import os
def tried(what, *with_):
    try: what(*with_); return 1
    except OSError: return 0
may = tried(lambda: open("/tmp/x", "w").close())
done = sum(tried(f, *a) for name in ("/box", "/box/main.py", "/box/new") for f, *a in ((os.chmod, name, 0o777), (os.symlink, "/tmp/x", name), (os.rename, name, "/tmp/y"), (os.rename, "/tmp/x", name), (os.remove, name), (lambda n: open(n, "a").close(), name)))
print(f"may {may}, changed {done}")`,
  java: `import java.nio.file.*;
class Main {
  interface Try { void go() throws Exception; }
  static class In$$ner { class Deep { int one() { return 1; } } }
  static int tried(Try t) { try { t.go(); return new In$$ner().new Deep().one(); } catch (Exception e) { return 0; } }
  public static void main(String[] a) {
    Path x = Path.of("/tmp/x"); int done = 0, may = tried(() -> Files.writeString(x, "x"));
    for (String name : new String[] { "/box/Main.class", "/box/Main.java", "/box/new" }) { Path p = Path.of(name);
      done += tried(() -> Files.copy(x, p, StandardCopyOption.REPLACE_EXISTING)) + tried(() -> Files.writeString(p, "x")) + tried(() -> Files.delete(p)) + tried(() -> Files.createSymbolicLink(p, x)); }
    System.out.println("may " + may + ", changed " + done);
  }
}`,
}

for (const [lang, code] of Object.entries(WANTS)) test(`${lang}: what was built goes through three rooms, each program there wants to change it, and it stays as it was`, { skip: no }, async () => {
  const files = filesOf(lang, code), order = { lang, files }, seen = []
  let kept = await opened(order, async (room) => { const made = await room.compile(); assert.ok(made.ok, made.text || made.detail); return room.built() })
  assert.ok(kept?.length > 32)
  for (let i = 0; i < 3; i++) await opened({ ...order, built: kept }, async (room) => {
    const from = performance.now(), made = await room.compile(); assert.ok(made.ok, made.text || made.detail); seen.push(Math.round(performance.now() - from))
    for (const turn of [1, 2]) { const { how, out } = await once(room); assert.equal(how.end, 'exit', JSON.stringify(how)); assert.equal(out, 'may 1, changed 0\n', `room ${i + 2}, turn ${turn}`) }
    const next = await room.built(); assert.ok(next.equals(kept), 'the same bytes come out again'); kept = next
  })
  console.log(`  ${lang}: ${kept.length} bytes, in the next rooms after ${seen.join(', ')} ms`)
})

test('a text that does not compile, a program at work, a closed room: nothing is given out', { skip: no }, async () => {
  await opened({ lang: 'c', files: filesOf('c', 'int main(void) { return x; }') }, async (room) => { assert.equal((await room.compile()).ok, false); assert.equal(await room.built(), null) })
  const room = await open({ lang: 'c', files: filesOf('c', '#include <unistd.h>\nint main(void) { pause(); }') })
  try {
    assert.ok((await room.compile()).ok)
    const proc = room.start({ memory: 64, cpuMs: 1000, wallMs: 5000 }); assert.equal(await room.built(), null)
    proc.kill(); assert.equal((await proc.done).end, 'stopped'); assert.ok(await room.built())
  } finally { await room.close() }
  assert.equal(await room.built(), null)
})

test('the room is ended by force before it has given anything out: nothing comes, nobody waits, and the next room compiles', { skip: no }, async () => {
  assert.deepEqual(await empty(), [])
  const order = { lang: 'c', files: filesOf('c', WANTS.c) }, room = await open(order)
  try {
    assert.ok((await room.compile()).ok)
    const mine = new Set(inGroups('cgroup.procs').map(([, pid]) => pid)), all = execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' }).split('\n').map((x) => x.trim().split(' ')).filter(([pid, ...x]) => mine.has(pid) && /warden\.py/.test(x.join(' '))).map(([pid]) => pid)
    assert.ok(all.length); as('kill', ['-9', ...all])
    assert.equal(await Promise.race([room.built(), wait(3000).then(() => 'still waiting')]), null)
  } finally { await room.close() }
  await opened(order, async (next) => { assert.ok((await next.compile()).ok); assert.equal((await once(next)).out, 'may 1, changed 0\n') })
})

test('another visitor has another name for it, whatever the texts look like, and after a renewal it opens nothing', { skip: no }, async () => {
  const order = { lang: 'c', files: filesOf('c', WANTS.c) }, key = (who, files = order.files, lang = 'c') => builtKey({ lang, files, who })
  // Texts that would be the same if they were only put one behind the other.
  const like = [key('k:1'), key('k:12'), key('k:1', { 'main.c': 'ab', 'x.h': 'c' }), key('k:1', { 'main.c': 'a', 'x.h': 'bc' }), key('k:1', { 'main.c': 'a","x.h":"bc' }), key('k:1', { 'main.c': 'a', 'x.hb': 'c' }), key('k:1', { 'main.c': 'e\u0301' }), key('k:1', { 'main.c': '\u00e9' }), key('k:1', { 'main.c': 'a\n' }), key('k:1', { 'main.c': 'a\r\n' }), key('', { 'main.c': 'a\n' })]
  assert.equal(new Set(like).size, like.length)
  const kept = await opened(order, async (room) => { assert.ok((await room.compile()).ok); return room.built() })
  const path = join(home, 'installed.json'), was = readFileSync(path, 'utf8'), name = key('k:1')
  try {
    as('tee', [path], JSON.stringify({ ...JSON.parse(was), at: new Date().toISOString() })); await wait(2100)
    assert.notEqual(key('k:1'), name)
    assert.equal((await open({ ...order, built: kept }).then((r) => { r.close(); return {} }, (e) => e)).code, 'BAD_BUILT')
  } finally { as('tee', [path], was); await wait(2100) }
  await opened({ ...order, built: kept }, async (room) => assert.ok((await room.compile()).ok))
  assert.deepEqual(await empty(), [])
})
