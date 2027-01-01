// What a visitor reads as memory, counted in three ways (room.js, SHOWN): which one is right more often? Programs that hold 0, 10, 50, 100 and 200 MB,
// in four new rooms, once from their start and once as the judge does it, in a later lap. A measurement: it is red only when a program doesn't answer.
//   node tests/judge/room/memory.mjs [languages]
import { open, state } from '../../../services/judge/room.js'
import { LANGUAGES } from '../../../services/judge/languages.js'
import { PROGRAMS } from './programs.mjs'

const there = state(), only = process.argv.slice(2), MB = 1 << 20, SIZES = [0, 10, 50, 100, 200], WAYS = ['level', 'ten', 'bare']
if (!there.ok) { console.log(there.why); process.exit(1) }
const long = { cpuMs: 10000, wallMs: 20000 }, sleep = (ms) => new Promise((yes) => setTimeout(yes, ms)), tell = (x) => (x / MB).toFixed(x < 9.95 * MB ? 1 : 0)
// Right: within 5 MB, or a tenth of a large number. What is rounded up to full 10 MB is right when it is the next one, and "under 10" counts for nothing at all.
const right = { level: (x, n) => Math.abs(x / MB - n) <= Math.max(5, n / 10), ten: (x, n) => Math.round(x / MB) === Math.max(10, Math.ceil(n / 10) * 10) }; right.bare = right.level
const all = {}, far = {}; let bad = 0

for (const l of LANGUAGES.filter((x) => there.languages[x.id] && (!only.length || only.includes(x.id)))) {
  const version = there.languages[l.id].includes(l.standard) ? l.standard : there.languages[l.id][0], seen = {}
  for (let round = 0; round < 4; round++) {
    const room = await open({ lang: l.id, version, files: { [l.file]: PROGRAMS[l.id] } })
    try {
      const made = await room.compile(); if (!made.ok) { bad++; console.log(`WRONG ${l.id} does not compile: ${made.text}`); continue }
      for (const lap of [false, true]) for (const n of SIZES) {
        let out = ''; const proc = room.start({ memory: 256, ...long, onOut: (b) => { out += b } })
        if (lap) { await sleep(300); await proc.lap(long) }
        proc.write(n ? `hold ${n}\n` : 'hello\n'); proc.end(); const how = await proc.done
        if (how.end !== 'exit' || out.trim() !== (n ? String(n) : 'hello')) { bad++; console.log(`WRONG ${l.id} ${n} MB: ${how.end} ${how.code ?? how.signal ?? ''} ${out.slice(0, 80)}`); continue }
        const row = (seen[`${n} MB ${lap ? 'in a later lap' : 'from the start'}`] ||= { level: [], ten: [], bare: [] })
        for (const w of WAYS) {
          const x = how.ways[w], key = `${l.id} ${w}`; row[w].push(tell(x)); all[key] ||= [0, 0]; all[key][1]++; if (right[w](x, n)) all[key][0]++
          far[key] = Math.max(far[key] || 0, Math.abs(x / MB - (w === 'ten' ? Math.max(10, n) : n)))
        }
      }
    } finally { await room.close() }
  }
  console.log(`${l.id} ${version}, MB shown in four rooms`)
  for (const [what, row] of Object.entries(seen)) console.log(`  ${what.padEnd(26)} ${WAYS.map((w) => `${w} ${row[w].join(' ').padEnd(20)}`).join(' | ')}`)
  console.log(`  RIGHT ${WAYS.map((w) => `${w} ${all[`${l.id} ${w}`]?.join(' of ')}, at most ${far[`${l.id} ${w}`]?.toFixed(1)} off`).join(' | ')}`)
}
process.exit(bad ? 1 : 0)
