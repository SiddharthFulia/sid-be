// Two questions about a room that is refused. Does the look at the folders of the server see one that could be written? And does a room that
// was refused, or that nobody wanted any more while it opened, leave something running? Both are looked at from outside, without asking the room.
// It changes the room, so it is only for a computer that is thrown away afterwards (JUDGE_TEST_BREAK=1).
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism, homedir } from 'node:os'
import { join } from 'node:path'
import { open } from '../../../services/judge/room.js'
import { once, skip, there, wait } from '../room/help.mjs'

const no = skip || (process.env.JUDGE_TEST_BREAK ? false : 'changes the room, so only on a computer for tests')
const system = there.mode === 'system', home = process.env.JUDGE_HOME || (system ? '/opt/sid-judge' : join(homedir(), '.sid-judge'))
const warden = join(home, 'bin/warden.py'), unit = system ? '/etc/systemd/system/sid-judge@.service' : join(homedir(), '.config/systemd/user/sid-judge@.service')
// Always this user's own: on GitHub the folder of the user before `sudo -u` stands in there.
const mine = `/run/user/${process.getuid?.()}`, env = { ...process.env, LC_ALL: 'C', XDG_RUNTIME_DIR: mine, DBUS_SESSION_BUS_ADDRESS: `unix:path=${mine}/bus` }
const as = (word, args, input) => spawnSync(system ? 'sudo' : word, system ? ['-n', 'env', 'LC_ALL=C', word, ...args] : args, { encoding: 'utf8', input, env })
const files = { 'main.py': 'print("ran")' }

function inside() {
  const all = spawnSync('find', ['/sys/fs/cgroup', '-path', '*sidjudge.slice*', '-name', 'cgroup.procs'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean)
  return all.flatMap((f) => { try { return readFileSync(f, 'utf8').split('\n').filter(Boolean) } catch { return [] } })
}
const called = (what) => execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' }).split('\n').map((x) => x.trim().match(/^(\d+) (.*)$/)).filter((m) => m && what.test(m[2])).map((m) => m[1])
/** Whatever belongs to a room, by its group and, for one that got out of the group, by its name. */
const still = () => [...new Set([...inside(), ...called(/^\/gvisor\/runsc |^runsc-(sandbox|gofer) |^\[gvisor_sentry\]|bin\/warden\.py$|^\S*bwrap --unshare/)])]
const named = (pid) => { try { return `${pid} ${readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ').trim().slice(0, 90) || readFileSync(`/proc/${pid}/comm`, 'utf8').trim()}` } catch { return `${pid} just ended` } }
/** What is still there after up to eight seconds, with its name. Nothing means: nothing for half a second, because a room that was called begins a moment later. */
async function gone(ms = 8000) {
  const until = Date.now() + ms
  for (let quiet = Date.now(), last = []; ;) {
    const now = still(); if (now.length) { quiet = Date.now(); last = now.map(named) }
    if (Date.now() - quiet > 500) return []
    if (Date.now() > until) return last
    await wait(25)
  }
}
const tried = () => open({ lang: 'python', files }).then((room) => room, (e) => e)

function put(file, text) {
  if (file === warden) { writeFileSync(file, text); return }
  const r = as('tee', [file], text); assert.equal(r.status, 0, r.stderr)
  const again = as('systemctl', [...(system ? [] : ['--user']), 'daemon-reload']); assert.equal(again.status, 0, again.stderr)
}
/** Does something while lines of the warden or the service are others, and puts them back whatever happens. */
async function changed(list, does) {
  const was = new Map()
  try {
    for (const [file, from, to] of list) {
      const text = readFileSync(file, 'utf8'); if (!was.has(file)) was.set(file, text)
      assert.ok(text.includes(from), `not in ${file} any more: ${from}`); put(file, text.replaceAll(from, to))
    }
    return await does()
  } finally { for (const [file, text] of was) put(file, text) }
}

// ── the folders of the server ───────────────────────────────────────────────

const PLACES = ['/base', '/lang', '/gvisor', '/room']
/** What the kernel says about the folders in an open room, and what happens to somebody with every right who writes there. */
function folders() {
  const [pid] = called(/^\/gvisor\/runsc --root/); assert.ok(pid, 'gVisor is not to be seen')
  const rows = as('cat', [`/proc/${pid}/mountinfo`]).stdout.split('\n').map((x) => x.split(' ')), touch = (path) => as('touch', [`/proc/${pid}/root${path}/tried`]).stderr
  // The same way to a place that may be written: whatever it says, it is not "read only".
  assert.doesNotMatch(touch('/tmp'), /Read-only/)
  return PLACES.map((place) => {
    const last = rows.filter((x) => x[4] === place).at(-1); assert.ok(last, `${place} is no folder of its own`)
    return `${place} ${last[5].split(',').includes('ro') && /Read-only file system/.test(touch(place)) ? 'read only' : 'CAN BE WRITTEN'}`
  })
}
const FIXED = PLACES.map((x) => `${x} read only`)
async function opensFixed(name) {
  const room = await tried(); assert.ok(room.close, `${name}: ${room.detail || room.message}`)
  try { const seen = folders(); console.log(`  ${name}: ${seen.join(', ')}`); assert.deepEqual(seen, FIXED) } finally { await room.close() }
  assert.deepEqual(await gone(), [])
}
const TIED = "'--ro-bind', HOME + '", LOOSE = "'--bind', HOME + '"
const SERVICE = system ? [unit, 'ProtectSystem=strict\n', `ProtectSystem=strict\nReadWritePaths=${home}\n`] : [unit, `BindReadOnlyPaths=${home}`, `BindPaths=${home}`]

test('the folders of the server in a room: the kernel lets nobody write there', { skip: no }, () => opensFixed('as it is'))
test('only bubblewrap makes them read only: no room opens, the service has to do it as well', { skip: no }, () => changed([SERVICE], async () => {
  const e = await tried(); if (e.close) { await e.close(); assert.fail('a room opened') }
  console.log(`  ${String(e.detail).slice(0, 200)}`); assert.equal(e.code, 'NO_ROOM'); assert.match(String(e.detail), /a wall is missing: service \(.*around it: files,/); assert.deepEqual(await gone(), [])
}))
test('only the service makes them read only: still nobody can write there', { skip: no }, () => changed([[warden, TIED, LOOSE]], () => opensFixed('without bubblewrap')))
for (const place of PLACES) test(`nobody makes ${place} read only: no room opens, and that is the reason`, { skip: no }, () => changed([SERVICE, [warden, `${TIED}${place}'`, `${LOOSE}${place}'`]], async () => {
  const e = await tried(); if (e.close) { const seen = folders(); await e.close(); assert.fail(`a room opened: ${seen.join(', ')}`) }
  console.log(`  ${String(e.detail).slice(0, 160)}`); assert.equal(e.code, 'NO_ROOM'); assert.match(String(e.detail), /a wall is missing: [a-z, ]*\breadonly\b/); assert.deepEqual(await gone(), [])
}))

// ── what is left behind ─────────────────────────────────────────────────────

const REFUSED = [
  ['because a wall is missing', "'--unshare-uts',", ''],
  ['in the moment it begins', 'self.line(15)', 'self.line(-1)'],
  ['because its processes are not in its group', "write(ROOM + '/cgroup.procs', os.getpid())", 'pass'],
]
for (const [why, from, to] of REFUSED) test(`a room is refused ${why}: nothing of it goes on, six times`, { skip: no }, () => changed([[warden, from, to]], async () => {
  const took = []
  for (let i = 0; i < 6; i++) {
    const begun = Date.now(), e = await tried(); if (e.close) { await e.close(); assert.fail('a room opened') }
    assert.equal(e.code, 'NO_ROOM', e.message); assert.deepEqual(await gone(), [], `${i + 1}. room: ${e.detail}`); took.push(Date.now() - begun)
  }
  console.log(`  refused and gone after ${took.join(', ')} ms`)
  // A visitor waits for the next room, not for one that hangs.
  assert.ok(Math.max(...took) < 10000, took.join(', '))
}))

test('the page is closed while the room opens, sooner and later: nothing goes on, and its cores are free again', { skip: no }, async () => {
  const ends = []
  for (let ms = 0; ms <= 220; ms += 20) {
    const stop = new AbortController(), at = setTimeout(() => stop.abort(), ms)
    ends.push(await open({ lang: 'python', files, signal: stop.signal }).then(async (room) => { clearTimeout(at); await room.close(); return 'open' }, () => 'closed'))
    assert.deepEqual(await gone(), [], `closed after ${ms} ms`)
  }
  console.log(`  ${ends.join(' ')}`); assert.equal(ends[0], 'closed')
  // Two rooms side by side have two cores each, the last ones first. A core that an ended room still held would be missing here.
  const n = availableParallelism(), both = []
  try { for (let i = 0; i < 2; i++) both.push(await open({ lang: 'python', files })); assert.deepEqual(both.map((r) => r.ready.cores), n < 4 ? [[], []] : [[n - 2, n - 1], [n - 4, n - 3]]) } finally { for (const r of both) await r.close() }
})

test('everything back in its place: a room opens and runs', { skip: no }, async () => {
  const room = await open({ lang: 'python', files })
  try { assert.ok((await room.compile()).ok); assert.equal((await once(room)).out, 'ran\n') } finally { await room.close() }
  assert.deepEqual(await gone(), [])
})
