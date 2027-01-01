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
      // What the compiler made starts in another room as well, without a second compiler, and says the same. And it comes out the same after programs ran.
      const kept = await room.built(), t2 = performance.now(); if (!kept?.length) wrong('nothing built', made)
      const second = await open({ lang: l.id, version: id, files: { [l.file]: PROGRAMS[l.id] }, built: kept }), again = await second.compile(), ms2 = performance.now() - t2
      const same = again.ok ? await once(second, { input: 'hello\n' }) : { out: '' }; if (same.out !== 'hello\n') wrong('built in another room', { again, same })
      // And it shows the same memory there: nothing for an empty program, what it holds for one that holds something.
      const there50 = await once(second, { input: 'hold 50\n', cpuMs: 10000, wallMs: 20000 }); if (same.how?.memory > 4 << 20 || there50.how.memory < 45 << 20 || there50.how.memory > 75 << 20) wrong('memory in another room', { same, there50 }); await second.close()
      const hello = []; for (let i = 0; i < 5; i++) hello.push(await once(room, { input: 'hello\n' }))
      if (hello.some((h) => h.out !== 'hello\n')) wrong('hello', hello[0])
      const n = ROUNDS[id.startsWith('pypy') ? 'pypy' : l.id]
      const compute = await once(room, { input: `compute ${n}\n`, cpuMs: 20000, wallMs: 40000 }); if (compute.out.trim() !== checksum(n)) wrong('compute', compute)
      const read = await once(room, { input: large, cpuMs: 20000, wallMs: 40000 }); if (read.out.trim() !== sum) wrong('sum', read)
      const loop = await once(room, { input: 'loop\n', cpuMs: 1000, wallMs: 4000 }); if (loop.how.end !== 'time') wrong('loop', loop)
      const memory = await once(room, { input: 'memory\n', cpuMs: 10000, wallMs: 20000 }); if (memory.how.end !== 'memory') wrong('memory', memory)
      const output = await once(room, { input: 'output\n', outputBytes: 1e6, cpuMs: 10000, wallMs: 20000 }); if (output.how.end !== 'output' || output.out.length !== 1e6) wrong('output', output.how)
      const crash = await once(room, { input: 'crash\n' }); if (!(crash.how.end === 'signal' || crash.how.end === 'exit' && crash.how.code !== 0)) wrong('crash', crash)
      // What a visitor sees as memory is the program alone: nothing for an empty one, what it holds for one that holds something, and the limit is its own.
      const shown = Math.max(...hello.map((x) => x.how.memory)) / 1048576; if (shown > 4) wrong('an empty program shows memory', hello.map((x) => mb(x.how.whole)))
      const hold = async (n) => once(room, { input: `hold ${n}\n`, cpuMs: 10000, wallMs: 20000 }), h50 = await hold(50), h200 = await hold(200), h300 = await hold(300)
      if (h50.out.trim() !== '50' || h50.how.memory < 45 << 20 || h50.how.memory > 75 << 20) wrong('50 MB', h50)
      // The same when the program has started long ago and then gets its test, as the judge does it.
      const later = room.start({ memory: 256, cpuMs: 10000, wallMs: 20000 }); await new Promise((yes) => setTimeout(yes, 400)); await later.lap({ cpuMs: 10000, wallMs: 20000 })
      const idle = (await later.usage()).memory; later.write('hold 50\n'); later.end(); const l50 = await later.done; if (idle > 4 << 20 || l50.memory < 45 << 20 || l50.memory > 75 << 20) wrong('50 MB in a later lap', { idle, l50 })
      if (h200.how.end !== 'exit' || h200.out.trim() !== '200') wrong('200 MB of 256', h200)
      if (h300.how.end !== 'memory') wrong('300 MB of 256', h300)
      // The program after one whose memory was full must not be told that its own is.
      const turns = id === l.standard ? 50 : 4, rests = []; let fresh = 0
      for (let i = 0; i < turns; i++) {
        await once(room, { input: 'memory\n', cpuMs: 10000, wallMs: 20000 }); const next = await once(room, { input: 'hello\n' })
        if (next.out !== 'hello\n' || next.how.end !== 'exit' || next.how.memory > 4 << 20) { wrong(`the one after a full memory, turn ${i}`, next); if (bad.length > 30) break }
        if (next.how.rested < 0) fresh++; else rests.push(next.how.rested)
      }
      const h = hello.map((x) => x.how).sort((a, b) => a.cpuMs - b.cpuMs)[2]
      rows.push([name, opened, made.ms, made.cpuMs, mb(made.memory), `${ms2.toFixed(0)}/${Math.round(kept.length / 1024)}K`, h.cpuMs, h.wallMs, shown.toFixed(1), mb(h.whole), mb(h.rss), mb(h50.how.memory), mb(h200.how.memory), `${rests.sort((a, b) => a - b)[rests.length >> 1] ?? '-'}/${rests.at(-1) ?? '-'} ${fresh}x`, compute.how.cpuMs, read.how.cpuMs, mb(read.how.memory), loop.how.cpuMs, mb(memory.how.memory), memory.how.cpuMs, output.how.cpuMs, `${crash.how.end} ${crash.how.signal || crash.how.code}`].map((x) => typeof x === 'number' ? String(Math.round(x)) : x))
    } catch (e) { wrong('room', { why: e.message, detail: e.detail }) } finally { await room.close() }
  }
}
const head = ['version', 'open', 'compile', 'its cpu', 'its MB', 'again', 'hello', 'wall', 'shows', 'holds', 'rss', '50', '200', 'rest ms, new', 'compute', 'large', 'its MB', 'loop', 'full at', 'cpu', 'output', 'crash']
const wide = head.map((x, i) => Math.max(x.length, ...rows.map((r) => r[i].length)))
for (const r of [head, ...rows]) console.log(r.map((x, i) => i ? x.padStart(wide[i]) : x.padEnd(wide[i])).join('  '))
for (const b of bad) console.log('WRONG ' + b)
console.log(`${rows.length} versions, ${bad.length} wrong`)
process.exit(bad.length || !rows.length ? 1 : 0)
