// Every installed version does the same seven things, and the room says each time what happened.
//   node tests/judge/room/languages.mjs [language …]
import { LANGUAGES } from '../../../services/judge/languages.js'
import { open, state } from '../../../services/judge/room.js'
import { once } from './help.mjs'
import { PROGRAMS, ROUNDS, checksum } from './programs.mjs'

const there = state(), only = process.argv.slice(2), mb = (n) => Math.round(n / 1048576), rows = [], bad = []
if (!there.ok) { console.log(there.why); process.exit(1) }
const numbers = Array.from({ length: 1e6 }, (_, i) => (i * 7919) % 1000003), sum = String(numbers.reduce((a, b) => a + b, 0))
const lines = []; for (let i = 0; i < numbers.length; i += 10) lines.push(numbers.slice(i, i + 10).join(' '))
const large = `sum\n${lines.join('\n')}\n`
console.log(`${there.mode}, gVisor ${there.gvisor}. Large input: ${(large.length / 1e6).toFixed(1)} MB. Times are processor time in ms, memory in MB`)

for (const l of LANGUAGES) {
  if (only.length && !only.includes(l.id)) continue
  for (const id of there.languages[l.id] || []) {
    const name = `${l.id}/${id}`, wrong = (what, x) => bad.push(`${name} ${what}: ${JSON.stringify(x).slice(0, 900)}`)
    const t = performance.now(), room = await open({ lang: l.id, version: id, files: { [l.file]: PROGRAMS[l.id] } }), opened = performance.now() - t
    try {
      const made = await room.compile()
      if (!made.ok) { wrong('compile', made); continue }
      const hello = []; for (let i = 0; i < 5; i++) hello.push(await once(room, { input: 'hello\n' }))
      if (hello.some((h) => h.out !== 'hello\n')) wrong('hello', hello[0])
      const n = ROUNDS[id.startsWith('pypy') ? 'pypy' : l.id]
      const compute = await once(room, { input: `compute ${n}\n`, cpuMs: 20000, wallMs: 40000 }); if (compute.out.trim() !== checksum(n)) wrong('compute', compute)
      const read = await once(room, { input: large, cpuMs: 20000, wallMs: 40000 }); if (read.out.trim() !== sum) wrong('sum', read)
      const loop = await once(room, { input: 'loop\n', cpuMs: 1000, wallMs: 4000 }); if (loop.how.end !== 'time') wrong('loop', loop)
      const memory = await once(room, { input: 'memory\n', cpuMs: 10000, wallMs: 20000 }); if (memory.how.end !== 'memory') wrong('memory', memory)
      const output = await once(room, { input: 'output\n', outputBytes: 1e6, cpuMs: 10000, wallMs: 20000 }); if (output.how.end !== 'output' || output.out.length !== 1e6) wrong('output', output.how)
      const crash = await once(room, { input: 'crash\n' }); if (!(crash.how.end === 'signal' || crash.how.end === 'exit' && crash.how.code !== 0)) wrong('crash', crash)
      const h = hello.map((x) => x.how).sort((a, b) => a.cpuMs - b.cpuMs)[2]
      rows.push([name, opened, made.ms, made.cpuMs, mb(made.memory), h.cpuMs, h.wallMs, mb(h.memory), mb(h.rss), compute.how.cpuMs, read.how.cpuMs, mb(read.how.memory), loop.how.cpuMs, mb(memory.how.memory), memory.how.cpuMs, output.how.cpuMs, `${crash.how.end} ${crash.how.signal || crash.how.code}`].map((x) => typeof x === 'number' ? String(Math.round(x)) : x))
    } catch (e) { wrong('room', { why: e.message, detail: e.detail }) } finally { await room.close() }
  }
}
const head = ['version', 'open', 'compile', 'its cpu', 'its MB', 'hello', 'wall', 'MB', 'rss', 'compute', 'large', 'its MB', 'loop', 'full at', 'cpu', 'output', 'crash']
const wide = head.map((x, i) => Math.max(x.length, ...rows.map((r) => r[i].length)))
for (const r of [head, ...rows]) console.log(r.map((x, i) => i ? x.padStart(wide[i]) : x.padEnd(wide[i])).join('  '))
for (const b of bad) console.log('WRONG ' + b)
console.log(`${rows.length} versions, ${bad.length} wrong`)
process.exit(bad.length || !rows.length ? 1 : 0)
