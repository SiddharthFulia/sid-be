// A wall is missing: nothing runs. Takes one wall after the other out of the installed room, looks that it refuses, and puts it back.
// Only for a computer that is thrown away afterwards (JUDGE_TEST_BREAK=1), never on the server.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { _openRaw, check, open } from '../../../services/judge/room.js'
import { findVersion } from '../../../services/judge/languages.js'
import { empty, skip, there } from './help.mjs'

const no = skip || (process.env.JUDGE_TEST_BREAK ? false : 'changes the room, so only on a computer for tests')
const home = process.env.JUDGE_HOME || (there.mode === 'system' ? '/opt/sid-judge' : join(homedir(), '.sid-judge'))
const warden = join(home, 'bin/warden.py'), files = { 'main.py': 'print("ran")' }

const opens = async () => { const room = await open({ lang: 'python', files }); await room.close() }
async function refused(name) {
  const e = await open({ lang: 'python', files }).then((r) => r.close().then(() => null), (x) => x)
  assert.ok(e, `${name}: a room opened`); assert.equal(e.code, 'NO_ROOM', e.message); console.log(`  ${name}: refused (${String(e.detail).slice(0, 300)})`)
  assert.equal((await check()).ok, false); assert.deepEqual(await empty(), [])
}
async function without(name, from, to) {
  await opens()      // with every wall it does, else the refusal below shows nothing
  const text = readFileSync(warden, 'utf8'); assert.ok(text.includes(from), from)
  writeFileSync(warden, text.replaceAll(from, to))
  try { await refused(name) } finally { writeFileSync(warden, text) }
}

for (const part of ['net', 'pid', 'ipc', 'uts', 'cgroup']) test(`without a ${part} namespace of its own: refused`, { skip: no }, () => without(`no ${part} namespace`, `'--unshare-${part}', `, ''))
test('without a limit for memory: refused', { skip: no }, () => without('no memory limit', "'+memory +pids'", "'+pids'"))
test('without a limit for processes: refused', { skip: no }, () => without('no process limit', "'+memory +pids'", "'+memory'"))
test('with a system that can be written: refused', { skip: no }, () => without('writable', "'root': {'path': '/base', 'readonly': True}", "'root': {'path': '/state', 'readonly': False}"))

test('without gVisor: refused', { skip: no }, async () => {
  await opens()
  const runsc = join(home, 'gvisor/runsc')
  renameSync(runsc, runsc + '.away'); copyFileSync(join(home, 'room/inner'), runsc)
  try { await refused('no gVisor') } finally { renameSync(runsc + '.away', runsc) }
})

test('other options for gVisor: only the three that are measured, and only while the room is set to measuring', { skip: no }, async () => {
  const wanted = ['--directfs=true', '--network=host', '--network=sandbox', '--platform=ptrace', '--TESTONLY-unsafe-nonroot=true', '--host-uds=all', '--host-settings=adjust']
  const call = async () => { const room = await _openRaw({ socket: there.socket, v: findVersion('python'), files, flags: wanted, talk: true }); await room.close(); return room.ready.call }
  const setup = () => spawnSync('bash', ['scripts/judge-setup.sh', 'check'], { encoding: 'utf8' })
  const plain = await call(); for (const w of wanted) assert.ok(!plain.includes(w), w)
  writeFileSync(join(home, 'measure'), '')
  try {
    const measured = await call(); assert.ok(measured.includes(wanted[0])); for (const w of wanted.slice(1)) assert.ok(!measured.includes(w), w)
    const r = setup(); assert.equal(r.status, 1); assert.match(r.stderr, /set to measuring/)
  } finally { rmSync(join(home, 'measure')) }
})

test('without the service: refused', { skip: no }, async () => {
  const e = await _openRaw({ socket: '/run/nobody.sock', v: findVersion('python'), files }).catch((x) => x)
  assert.equal(e.code, 'NO_ROOM')
})

test('the setup has not finished, or its note is broken: refused', { skip: no }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'judge-')), was = process.env.JUDGE_HOME
  process.env.JUDGE_HOME = dir
  try {
    for (const note of ['{"version":1,"ready":false,"why":"x"}', '{"version":99,"ready":true}', 'nothing']) {
      writeFileSync(join(dir, 'installed.json'), note); await new Promise((yes) => setTimeout(yes, 2100))
      assert.equal((await open({ lang: 'python', files }).catch((x) => x)).code, 'NO_ROOM', note)
    }
  } finally { if (was === undefined) delete process.env.JUDGE_HOME; else process.env.JUDGE_HOME = was; rmSync(dir, { recursive: true }) }
  await new Promise((yes) => setTimeout(yes, 2100))
})

test('nobody has renewed the walls for 90 days: refused', { skip: no }, async () => {
  const file = join(home, 'looked'), old = Date.now() / 1000 - 91 * 86400
  utimesSync(file, old, old); await new Promise((yes) => setTimeout(yes, 2100))
  try { const e = await open({ lang: 'python', files }).catch((x) => x); assert.equal(e.code, 'NO_ROOM'); assert.match(e.message, /90 days/) } finally { utimesSync(file, new Date(), new Date()) }
  await new Promise((yes) => setTimeout(yes, 2100))
})

test('everything back in its place: runs again', { skip: no }, opens)
