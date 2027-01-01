// Some thousand rooms, opened and closed in every way there is: how many leave their empty groups in the kernel, and what does one of them cost?
// Three times on the same computer: the warden doesn't wait for its sandbox, it does, and the slice sweeps as well.
// It changes the room, so it runs only on a computer that is thrown away afterwards (JUDGE_TEST_BREAK=1), never on the server.
//   JUDGE_TEST_BREAK=1 node tests/judge/room/many.mjs [rooms]
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { open } from '../../../services/judge/room.js'
import { empty, there, wait } from './help.mjs'

if (!there.ok || !process.env.JUDGE_TEST_BREAK) { console.log(there.ok ? 'This changes the room, so only on a computer for tests.' : there.why); process.exit(1) }
const own = there.mode === 'system', uid = process.getuid(), MANY = Number(process.argv[2]) || 2000, env = { ...process.env, XDG_RUNTIME_DIR: `/run/user/${uid}` }
const home = process.env.JUDGE_HOME || (own ? '/opt/sid-judge' : join(homedir(), '.sid-judge')), warden = join(home, 'bin/warden.py')
const slice = own ? '/etc/systemd/system/sidjudge.slice' : join(homedir(), '.config/systemd/user/sidjudge.slice')
const SLICE = own ? '/sys/fs/cgroup/sidjudge.slice' : `/sys/fs/cgroup/user.slice/user-${uid}.slice/user@${uid}.service/sidjudge.slice`
const root = (word, args, input) => { const r = own ? spawnSync('sudo', ['-n', word, ...args], { input }) : spawnSync(word, args, { input, env }); if (r.status !== 0) throw new Error(`${word}: ${r.stderr}`) }
const put = (text) => { if (own) root('tee', [slice], text); else writeFileSync(slice, text); root('systemctl', [...(own ? [] : ['--user']), 'daemon-reload']) }
const groups = () => { try { return readdirSync(SLICE, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name.startsWith('sid-judge@')).map((d) => d.name) } catch (e) { if (e.code === 'ENOENT') return []; throw e } }
const look = (file) => { try { return readFileSync(file, 'utf8').trim().replaceAll('\n', ' ') } catch (e) { return e.code } }
const kernel = () => { const m = readFileSync('/proc/meminfo', 'utf8'), n = (k) => Number(new RegExp(`^${k}:\\s+(\\d+)`, 'm').exec(m)[1]); return { slab: n('Slab'), percpu: n('Percpu') } }
let wrong = 0; const no = (what) => { wrong++; console.log(`  WRONG ${what}`) }

// Every way a room can end. Each time at another moment, always the same ones.
const files = (code) => ({ lang: 'python', files: { 'main.py': code } })
const started = async (code, ms, memory = 256) => {
  const room = await open(files(code))
  try { const made = await room.compile(); if (!made.ok) throw new Error(made.text || made.end); const p = room.start({ memory, cpuMs: 5000, wallMs: 9000 }); p.end(); await (ms == null ? p.done : wait(ms)) } finally { await room.close() }
}
const WAYS = {
  'after its program': () => started('pass'),
  'while it computes': (i) => started('while True: pass', i * 7919 % 90),
  'while it takes 300 MB': (i) => started('x = bytearray(300 << 20)\nfor i in range(0, len(x), 4096): x[i] = 1\nwhile True: pass', 30 + i * 7919 % 150, 500),
  'as soon as it is open': async () => { await (await open(files('pass'))).close() },
  'while it opens': async (i) => { const stop = new AbortController(); setTimeout(() => stop.abort(), i * 7919 % 120); await open({ ...files('pass'), signal: stop.signal }).then((r) => r.close(), (e) => { if (e !== stop.signal.reason) throw e }) },
}
// pauses: the slice is swept when the last room has gone, so the next one should come before, in and after that moment.
async function rooms(n, lanes = 2, pauses = [0]) {
  const names = Object.keys(WAYS), failed = {}; let next = 0; const t = performance.now()
  const lane = async () => { for (let i; (i = next++) < n;) { const way = names[i % names.length]; await wait(pauses[i % pauses.length]); try { await WAYS[way](i) } catch (e) { failed[`${way}: ${e.message} ${e.detail || ''}`] = (failed[`${way}: ${e.message} ${e.detail || ''}`] || 0) + 1 } } }
  await Promise.all(Array.from({ length: lanes }, lane))
  const ms = (performance.now() - t) / n, rest = await empty(); if (rest.length) no(`still there: ${rest.slice(0, 3).join(' · ')}`)
  for (const [what, times] of Object.entries(failed)) no(`${times} times ${what.slice(0, 300)}`)
  return ms
}
const opening = async () => { const all = []; for (let i = 0; i < 15; i++) { const t = performance.now(), r = await open(files('pass')); all.push(performance.now() - t); await r.close(); await empty() } return all.sort((a, b) => a - b)[7] }

console.log(`${there.mode}, systemd ${spawnSync('systemctl', ['--version'], { encoding: 'utf8' }).stdout.split('\n')[0]}`)
const text = { warden: readFileSync(warden, 'utf8'), slice: readFileSync(slice, 'utf8') }, WAITS = '        warden.leave()\n', SWEEPS = 'StopWhenUnneeded=yes\n'
if (!text.warden.includes(WAITS) || !text.slice.includes(SWEEPS)) { console.log('The room is another one than this test was written for.'); process.exit(1) }

// Would a group be seen at all?
{ const r = await open(files('pass')); if (groups().length !== 1) no(`one room is open, and ${groups().length} groups are seen`); await r.close(); await empty() }

const before = new Set()
try {
  for (const [name, waits, sweeps, n, ...how] of [['the warden does not wait, nobody sweeps', false, false, MANY], ['the warden waits, nobody sweeps', true, false, MANY], ['the warden waits, the slice sweeps', true, true, MANY >> 2], ['the same one by one, with pauses', true, true, MANY >> 2, 1, [0, 20, 70, 200]]]) {
    writeFileSync(warden, waits ? text.warden : text.warden.replace(WAITS, '        pass\n')); put(sweeps ? text.slice : text.slice.replace(SWEEPS, ''))
    const open1 = await opening(), ms = await rooms(n, ...how), sum = createHash('sha256').update(readFileSync(warden)).digest('hex').slice(0, 8); await wait(3000)
    const stay = groups().filter((g) => !before.has(g)); for (const g of stay) before.add(g)
    console.log(`${name}: ${stay.length} of ${n} rooms left their groups · a room every ${ms.toFixed(0)} ms · opening one ${open1.toFixed(0)} ms (middle of 15) · warden ${sum}`)
    for (const g of stay.slice(0, 5)) console.log(`  ${g}: ${look(`${SLICE}/${g}/cgroup.events`)}, processes "${look(`${SLICE}/${g}/room/cgroup.procs`)}", holds ${look(`${SLICE}/${g}/memory.current`)} bytes, highest ${look(`${SLICE}/${g}/room/memory.peak`)}`)
    if (sweeps && groups().length) no(`the slice should have swept, and there are ${groups().length} groups`)
  }

  // Groups left behind on purpose, as a room makes them: what do they cost, and does the sweep take them, whatever it was that left them?
  const made = Array.from({ length: 300 }, (_, i) => `${SLICE}/sid-judge@left-${i}.service`), shell = (line) => root('bash', ['-c', line, 'bash', ...made])
  put(text.slice.replace(SWEEPS, '')); let r = await open(files('pass')); await wait(1000); const was = kernel()
  shell('for g; do mkdir "$g" && echo "+memory +pids" > "$g/cgroup.subtree_control" && mkdir "$g/warden" "$g/room" || exit 1; done'); await wait(1000); const now = kernel()
  console.log(`300 groups of rooms that are gone: ${((now.slab - was.slab) / 300).toFixed(0)} kB of the kernel's memory for each, and ${((now.percpu - was.percpu) / 300).toFixed(0)} kB for its processors`)
  await r.close(); await empty(); await wait(2000); const stayed = groups().filter((g) => g.startsWith('sid-judge@left-')).length; console.log(`  without the sweep ${stayed} of them stay`); if (stayed !== 300) no('they should have stayed, so the next line shows nothing')
  put(text.slice); r = await open(files('pass')); const t = groups().length; await r.close(); await empty(); await wait(2000)
  const rest = groups().length, after = kernel(); console.log(`  with it there were ${t} while a room was open and ${rest} when it was closed; the kernel has ${after.slab + after.percpu - was.slab - was.percpu} kB more than before them`); if (rest) no('the sweep left some')
} finally { writeFileSync(warden, text.warden); put(text.slice) }
const last = await started('print(1)').then(() => 'opens', (e) => `${e.message} ${e.detail || ''}`); console.log(`everything back in its place: a room ${last}`); if (last !== 'opens') wrong++
console.log(`${wrong} wrong`); process.exit(wrong ? 1 : 0)
