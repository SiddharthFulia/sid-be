// The second wall alone. gVisor is taken out of the installed room and a program that only looks around (probe.c) stands in its place: what the
// service and bubblewrap leave to it has to be as little as with gVisor. The room itself has to refuse such a sandbox each time.
// Only for a computer that is thrown away afterwards (JUDGE_TEST_BREAK=1), never on the server.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { homedir, networkInterfaces, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { open } from '../../../services/judge/room.js'
import { empty, skip, there } from '../room/help.mjs'

const no = skip || (process.env.JUDGE_TEST_BREAK ? false : 'changes the room, so only on a computer for tests')
const home = process.env.JUDGE_HOME || (there.mode === 'system' ? '/opt/sid-judge' : join(homedir(), '.sid-judge'))
const warden = join(home, 'bin/warden.py'), probe = join(home, 'room/probe'), PLACE = "'/gvisor/runsc', '--root'", PORT = 4270

const build = () => execFileSync('gcc', ['-O2', '-static', '-o', probe, fileURLToPath(new URL('probe.c', import.meta.url))])
const pairs = (text) => text.split('\n').map((row) => row.match(/([a-zA-Z_]+(?: \/[a-z]+)?)=(.*)$/)?.slice(1)).filter(Boolean)

/** What the probe said, as [name, value] pairs. */
async function instead(...words) {
  const text = readFileSync(warden, 'utf8')
  assert.equal(text.split(PLACE).length, 2, 'the call of gVisor in the warden has changed, this test has to follow')
  build()
  writeFileSync(warden, text.replace(PLACE, () => `${['/room/probe', ...words].map((w) => JSON.stringify(String(w))).join(', ')}, '--root'`))
  try {
    const e = await open({ lang: 'python', files: { 'main.py': '' } }).then((r) => r.close().then(() => null), (x) => x)
    assert.ok(e, 'a room opened without gVisor'); assert.equal(e.code, 'NO_ROOM')
    console.log(`  ${String(e.detail).replaceAll('\n', ' · ').slice(0, 1500)}`)
    assert.deepEqual(await empty(), [])
    return pairs(String(e.detail))
  } finally { writeFileSync(warden, text); rmSync(probe, { force: true }) }
}

test('without gVisor: no network, no file of the server, nothing to write, the refused calls are refused', { skip: no }, async (t) => {
  let knocked = 0
  const tcp = createServer(() => { knocked++ }).listen(PORT, '0.0.0.0'); await once(tcp, 'listening')
  const unix = createServer(() => { knocked++ }).listen('\0judge-check'); await once(unix, 'listening')
  const secrets = [join(homedir(), 'judge-check-secret'), join(tmpdir(), 'judge-check-secret')]
  for (const f of secrets) writeFileSync(f, 'secret')
  t.after(() => { tcp.close(); unix.close(); for (const f of secrets) rmSync(f, { force: true }) })
  const own = Object.values(networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal)?.address || '127.0.0.1'
  const words = ['walls', own, String(PORT), ...secrets, process.cwd(), home, '/etc/passwd', '/home', '/root', '/run', '/var', '/usr', '/sys']
  // Outside the room the same probe has to reach all of it, else the refusals below show nothing.
  build(); const free = pairs(execFileSync(probe, words, { encoding: 'utf8' })); console.log('  outside: ' + free.map((x) => x.join('=').trim()).join(' · '))
  for (const [name, want] of [['server', 'open'], ['abstract', 'open'], ['keyring', 'answered']]) assert.equal(free.find(([k]) => k === name)[1], want, name)
  assert.ok(!free.some(([k, v]) => k === 'file' && v === 'not there'))
  await new Promise((yes) => setTimeout(yes, 200)); assert.equal(knocked, 2); knocked = 0
  const said = await instead(...words)
  const all = (name) => said.filter(([k]) => k === name).map(([, v]) => v), one = (name) => all(name)[0]
  assert.ok(said.some(([k]) => k === 'end'), 'the probe did not come to its end')
  for (const name of ['internet', 'server', 'abstract']) assert.equal(one(name), 'refused', name)
  assert.equal(knocked, 0)
  assert.equal(all('file').length, 11); assert.deepEqual(all('file').filter((x) => x !== 'not there'), [])
  for (const dir of ['/base', '/lang', '/gvisor', '/room']) assert.equal(one(`write ${dir}`), 'read only', dir)
  assert.ok(Number(one('processes')) <= 4, one('processes'))
  assert.equal(one('NoNewPrivs')?.trim(), '1'); assert.equal(one('Seccomp')?.trim(), '2')
  assert.equal(one('keyring'), 'refused'); assert.equal(one('io_uring'), 'refused')
})

test('without gVisor and before a limit of a program is set: the service holds the memory', { skip: no }, async () => {
  const held = (await instead('memory')).filter(([k]) => k === 'holds').map(([, v]) => Number(v))
  assert.ok(held.length, 'the probe did not run'); assert.ok(held.at(-1) <= 1800, `${held.at(-1)} MB`)
})

test('without gVisor and before a limit of a program is set: the service holds the number of processes', { skip: no }, async () => {
  const n = Number((await instead('processes')).find(([k]) => k === 'started')?.[1])
  assert.ok(n > 10, 'the probe did not run'); assert.ok(n <= 800, String(n))
})

test('everything back in its place: runs again', { skip: no }, async () => { const room = await open({ lang: 'python', files: { 'main.py': '' } }); await room.close() })
