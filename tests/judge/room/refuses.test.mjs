// A wall is missing: nothing runs. Takes one wall after the other out of the installed room, looks that it refuses, and puts it back.
// Only for a computer that is thrown away afterwards (JUDGE_TEST_BREAK=1), never on the server.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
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
// It has to be the wall that was taken away which says no, not something else that happens to be broken as well.
async function refused(name, wall) {
  const e = await open({ lang: 'python', files }).then((r) => r.close().then(() => null), (x) => x)
  assert.ok(e, `${name}: a room opened`); assert.equal(e.code, 'NO_ROOM', e.message); console.log(`  ${name}: refused (${String(e.detail).slice(0, 400)})`)
  assert.match(String(e.detail), wall, name)
  assert.equal((await check()).ok, false); assert.deepEqual(await empty(), [])
}
const missing = (...walls) => new RegExp(`a wall is missing: [a-z, ]*\\b(${walls.join('|')})\\b`)
async function without(name, wall, ...changes) {
  if (changes[0] !== 'open already') await opens()      // with every wall it does, else the refusal below shows nothing
  else changes.shift()
  const text = readFileSync(warden, 'utf8'); let less = text
  for (const [from, to] of changes) { assert.ok(less.includes(from), from); less = less.replaceAll(from, to) }
  writeFileSync(warden, less)
  try { await refused(name, wall) } finally { writeFileSync(warden, text) }
}
// The same for a line of the service, which systemd reads again.
const own = there.mode === 'system', unit = own ? '/etc/systemd/system/sid-judge@.service' : join(homedir(), '.config/systemd/user/sid-judge@.service')
const env = { ...process.env, XDG_RUNTIME_DIR: `/run/user/${process.getuid?.()}` }      // without it systemctl doesn't find the services of a user
const root = (word, args, input) => { const r = own ? spawnSync('sudo', ['-n', word, ...args], { input }) : spawnSync(word, args, { input, env }); assert.equal(r.status, 0, String(r.stderr)) }
const put = (text, file = unit) => { if (own) root('tee', [file], text); else writeFileSync(file, text); root('systemctl', [...(own ? [] : ['--user']), 'daemon-reload']) }
async function looser(name, from, to, what) {
  await opens()
  const text = readFileSync(unit, 'utf8'); assert.match(text, from)
  put(text.replace(from, to))
  try { await refused(name, new RegExp(`a wall is missing: [a-z, ]*service.*around it: [a-z ]*${what}`)) } finally { put(text) }
}

for (const part of ['net', 'pid', 'ipc', 'uts', 'cgroup']) test(`without a ${part} namespace of its own: refused`, { skip: no }, () => without(`no ${part} namespace`, missing('apart'), [`'--unshare-${part}',`, '']))
test('without a limit for memory: refused', { skip: no }, () => without('no memory limit', /memory/, ["'+memory +pids'", "'+pids'"]))
test('without a limit for processes: refused', { skip: no }, () => without('no process limit', /pids|limits/, ["'+memory +pids'", "'+memory'"]))
test('with a system that can be written: refused', { skip: no }, () => without('writable', missing('readonly'), ["'root': {'path': '/base', 'readonly': True}", "'root': {'path': '/state', 'readonly': False}"]))
// Two layers keep a folder of the server read only: the service, and bubblewrap inside it. When one is away the other still holds, so both are taken out.
const loose = (text) => own ? text.replace(/^ProtectSystem=.*$/m, `$&\nReadWritePaths=${home}`) : text.replace(/^BindReadOnlyPaths=/m, 'BindPaths=')
for (const [place, more] of [['/base', "'/base', '--ro-bind'"], ['/lang', "'/lang',"]]) {
  test(`with ${place} not read only on the server's side: refused`, { skip: no }, async () => {
    const text = readFileSync(unit, 'utf8'); await opens(); assert.notEqual(loose(text), text)
    put(loose(text))
    try { await without(`${place} not read only`, missing('readonly'), 'open already', [`'--ro-bind', HOME + '${place}', ${more}`, `'--bind', HOME + '${place}', ${more}`]) } finally { put(text) }
  })
}
test('the service with the compilers not read only: refused, though bubblewrap still keeps them so', { skip: no }, async () => {
  const text = readFileSync(unit, 'utf8'); await opens(); put(loose(text))
  try { await refused('not read only', /a wall is missing: service \(.*around it: files,/) } finally { put(text) }
})
test('with processes that are not in the group of the room: refused', { skip: no }, () => without('not in the group', missing('held'), ["write(ROOM + '/cgroup.procs', os.getpid())", 'pass']))
test('with a way to the network through everything that closes it: refused, and the first process inside says so', { skip: no }, async () => {
  const text = readFileSync(unit, 'utf8'); await opens()
  // The service holds three times: no network of the server, no kind of connection that leads out, no address. Without all of it the look from inside is asked.
  put(text.replace(/^(PrivateNetwork|RestrictAddressFamilies|IPAddressDeny)=.*\n/gm, ''))
  try { await without('a network', missing('network'), 'open already', ["'--unshare-net',", ''], ["'--network=none'", "'--network=host'"], ["('pid', 'network', 'ipc', 'uts', 'mount')", "('pid', 'ipc', 'uts', 'mount')"]) } finally { put(text) }
})
test('a part of gVisor without its own list of system calls counts as a missing wall', { skip: no }, () => {
  const row = (filters, more = {}) => ({ NoNewPrivs: '1', Seccomp: '2', Seccomp_filters: String(filters), ...more })
  const ask = (seen) => JSON.parse(execFileSync('python3', ['-I', '-B', '-c', 'import json,sys,importlib.util as u\ns=u.spec_from_file_location("w",sys.argv[1]); w=u.module_from_spec(s); s.loader.exec_module(w)\nprint(json.dumps(w.locked(json.loads(sys.argv[2]), 1)))', warden, JSON.stringify(seen)], { encoding: 'utf8' }))
  const good = [['runsc', row(1)], ['runsc-sandbox', row(2)], ['runsc-gofer', row(2)]]
  assert.equal(ask(good), true)
  assert.equal(ask([good[0], ['runsc-sandbox', row(1)], good[2]]), false); assert.equal(ask([good[0], good[1], ['runsc-gofer', row(1)]]), false)
  assert.equal(ask(good.slice(0, 2)), false); assert.equal(ask([good[0], good[2]]), false); assert.equal(ask([...good, ['runsc-sandbox', row(1)]]), false)
  assert.equal(ask([good[0], ['runsc-sandbox', row(2, { NoNewPrivs: '0' })], good[2]]), false); assert.equal(ask([good[0], good[1], ['runsc-gofer', row(2, { Seccomp: '0' })]]), false)
})

test('the service without its list of system calls: refused', { skip: no }, () => looser('no list of calls', /^SystemCallFilter.*\n/gm, '', 'calls'))
test('the service without a limit for memory, or with a larger one: refused', { skip: no }, async () => { await looser('no limit', /^MemoryMax=.*\n/m, '', 'limits'); await looser('a larger limit', /^MemoryMax=.*$/m, 'MemoryMax=2500M', 'limits') })
test('the service with swap, or with more processes: refused', { skip: no }, async () => { await looser('swap', /^MemorySwapMax=.*\n/m, '', 'limits'); await looser('processes', /^TasksMax=.*$/m, 'TasksMax=5000', 'limits') })
test('all rooms together without a limit: refused', { skip: no }, async () => {
  const slice = unit.replace('sid-judge@.service', 'sidjudge.slice'), text = readFileSync(slice, 'utf8')
  await opens(); put(text.replace(/^MemoryMax=.*\n/m, ''), slice)
  try { await refused('no limit for all', /service.*around it: [a-z ]*together/) } finally { put(text, slice) }
  await opens()
})
test('the service with the network of the server: refused', { skip: no }, () => looser('the network', /^PrivateNetwork=.*\n/m, '', 'network'))
test('the service as the owner of the compilers: refused', { skip: no || (own ? false : 'only where the setup may use sudo') }, () => looser('the owner', /^DynamicUser=.*\nUser=.*$/m, `User=${process.env.USER}`, 'user'))
test('one user for all rooms: refused', { skip: no || (own ? false : 'only where the setup may use sudo') }, () => looser('one user for all', /^User=.*\n/m, '', 'user'))

test('without gVisor: refused', { skip: no }, async () => {
  await opens()
  const runsc = join(home, 'gvisor/runsc')
  renameSync(runsc, runsc + '.away'); copyFileSync(join(home, 'room/inner'), runsc)
  try { await refused('no gVisor', /./) } finally { renameSync(runsc + '.away', runsc) }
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
    // Nobody's program runs meanwhile: neither by the note the judge reads nor by the warden itself.
    await new Promise((yes) => setTimeout(yes, 2100)); const e = await open({ lang: 'python', files }).catch((x) => x); assert.equal(e.code, 'NO_ROOM')
    const direct = await _openRaw({ socket: there.socket, v: findVersion('python'), files }).catch((x) => x); assert.match(String(direct.detail), /set to measuring/)
  } finally { rmSync(join(home, 'measure')) }
  await new Promise((yes) => setTimeout(yes, 2100)); await opens()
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
