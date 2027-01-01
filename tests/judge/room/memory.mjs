// What a visitor reads as memory: is it what the program holds? Programs that hold 0, 10, 50, 100 and 200 MB, in four new rooms, once from their start and
// once as the judge does it, in a later lap. Red when a number is further off than near() in help.mjs says.
//   node tests/judge/room/memory.mjs [languages]
import { open, state } from '../../../services/judge/room.js'
import { LANGUAGES } from '../../../services/judge/languages.js'
import { near, versionOf, wait } from './help.mjs'
import { PROGRAMS } from './programs.mjs'

const there = state(), only = process.argv.slice(2), MB = 1 << 20, SIZES = [0, 10, 50, 100, 200]
if (!there.ok) { console.log(there.why); process.exit(1) }
const long = { cpuMs: 10000, wallMs: 20000 }, tell = (x) => (x / MB).toFixed(x < 9.95 * MB ? 1 : 0)
let bad = 0

for (const l of LANGUAGES.filter((x) => there.languages[x.id] && (!only.length || only.includes(x.id)))) {
  const version = there.languages[l.id].includes(l.standard) ? l.standard : there.languages[l.id][0], v = versionOf(l, version), seen = {}, off = []
  for (let round = 0; round < 4; round++) {
    const room = await open({ lang: l.id, version, files: { [l.file]: PROGRAMS[l.id] } })
    try {
      const made = await room.compile(); if (!made.ok) { bad++; console.log(`WRONG ${l.id} does not compile: ${made.text}`); continue }
      for (const lap of [false, true]) for (const n of SIZES) {
        let out = ''; const proc = room.start({ memory: 256, ...long, onOut: (b) => { out += b } })
        if (lap) { await wait(300); await proc.lap(long) }
        proc.write(n ? `hold ${n}\n` : 'hello\n'); proc.end(); const how = await proc.done, what = `${n} MB ${lap ? 'in a later lap' : 'from the start'}`
        if (how.end !== 'exit' || out.trim() !== (n ? String(n) : 'hello')) { bad++; console.log(`WRONG ${l.id} ${what}: ${how.end} ${how.code ?? how.signal ?? ''} ${out.slice(0, 80)}`); continue }
        (seen[what] ||= []).push(tell(how.memory)); off.push(how.memory / MB - n)
        if (!near(how.memory, n, v)) { bad++; console.log(`WRONG ${l.id} ${what}: shows ${tell(how.memory)} MB, holds ${tell(how.whole)} in all`) }
      }
    } finally { await room.close() }
  }
  console.log(`${l.id} ${version}, MB shown in four rooms`)
  for (const [what, row] of Object.entries(seen)) console.log(`  ${what.padEnd(26)} ${row.join(' ')}`)
  if (off.length) console.log(`  ${off.filter((x) => Math.abs(x) <= 5).length} of ${off.length} within 5 MB, from ${Math.min(...off).toFixed(1)} to +${Math.max(...off).toFixed(1)}`)
}
console.log(`${bad} wrong`)
process.exit(bad ? 1 : 0)
