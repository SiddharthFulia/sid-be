// The last step of the setup (scripts/judge-setup.sh): tries every wall and every installed language through the same code the judge uses,
// measures what a start costs, and writes installed.json, which is what room.js goes by. What doesn't work isn't offered.
//   node prove.mjs          everything
//   node prove.mjs quick    the walls and one version of each language; the others stay as they were
//   node prove.mjs look     opens one room, writes nothing down, and says everything gVisor says when it does not open
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LANGUAGES, findVersion, toolsOf } from '../languages.js'
import { _openRaw } from '../room.js'
import { HELLO, SPEED } from './hello.js'

const home = process.env.JUDGE_HOME, socket = process.env.JUDGE_SOCKET, mode = process.env.JUDGE_KIND, quick = process.argv[2] === 'quick'
// During a renewal the note says "not ready"; what was known before lies beside it.
const old = ['installed.was', 'installed.json'].map((f) => { try { return JSON.parse(readFileSync(join(home, f), 'utf8')) } catch { return null } }).find(Boolean) || {}
const gvisor = (() => { try { return readFileSync(join(home, 'gvisor', 'version'), 'utf8').trim() } catch { return null } })()
const say = (line) => console.log(line.replaceAll(home, '(room)').replaceAll(process.env.HOME || home, '(home)'))      // the lines go into a log of the server
const keep = (o) => { writeFileSync(join(home, 'installed.new'), JSON.stringify(o) + '\n'); renameSync(join(home, 'installed.new'), join(home, 'installed.json')) }
const there = (v) => toolsOf(v).every((t) => existsSync(join(home, 'done', t)))
const mb = (n) => (n / 1048576).toFixed(1)
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]

if (process.argv[2] === 'look') {
  const v = { ...LANGUAGES[0].versions[0], lang: LANGUAGES[0] }, t = performance.now()
  try {
    const room = await _openRaw({ socket, v, files: {}, talk: true }); await room.close()
    say(`A room opened after ${Math.round(performance.now() - t)} ms. Every wall stands: ${Object.keys(room.ready.walls).join(', ')}`); say(`In it: ${room.ready.seen}`); process.exit(0)
  } catch (e) { say(`No room opened. ${e.message} ${e.detail || ''}`); say(e.log || 'gVisor said nothing.'); process.exit(2) }
}

/** Until the program has started and only waits: a tenth of a second in which it hardly used the processor. */
async function settled(proc) {
  for (let i = 0, was = -1; i < 40; i++) { await new Promise((yes) => setTimeout(yes, 100)); const { cpuMs } = await proc.usage(); if (cpuMs - was < 2 && i) return; was = cpuMs }
}

/** What it goes on holding then: the highest of a twentieth of a second in which it only waits. */
async function level(proc) {
  await settled(proc); await proc.lap({ cpuMs: 10000, wallMs: 20000 }); await new Promise((yes) => setTimeout(yes, 50))
  const { memory, bare = 0 } = await proc.usage(); return { held: memory, bare }
}

async function tryOut(v) {
  const files = { [v.lang.file]: HELLO[v.lang.id] }, same = Buffer.alloc(32), room = await _openRaw({ socket, v, files, same })
  let got, kept = null
  try {
    const made = await room.compile()
    if (!made.ok) return { why: `does not compile (${made.end}): ${made.text || made.detail || ''}`.slice(0, 1500) }
    const costs = [], all = [], levels = []; let said = '', how = null
    for (let i = 0; i < 6; i++) {
      let out = ''
      const proc = room.start({ memory: 256, outputBytes: 1000, cpuMs: 10000, wallMs: 20000, onOut: (b) => { out += b } })
      // Three times as fast as it goes, for the time. Three times the program first waits for its input, for the memory: a program that is over after
      // five milliseconds may be seen before or after its highest, one that waits is seen as it is.
      if (i > 2) levels.push(await level(proc))
      proc.write('21\n-4\n'); proc.end(); how = await proc.done
      if (i < 3) costs.push(how.cpuMs); all.push(how); said = out
      if (how.end !== 'exit' || how.code !== 0 || out !== '42\n-8\n') return { why: `ends with ${how.end} ${how.code ?? how.signal ?? ''}, says ${JSON.stringify(said.slice(0, 100))} ${how.stderr.slice(0, 800)} ${how.detail || ''}` }
    }
    got = { startMs: Math.round(middle(costs)), compileMs: Math.round(made.ms), compileMemory: made.memory, walls: room.ready.walls, all, level: { held: Math.max(...levels.map((x) => x.held)), bare: Math.max(...levels.map((x) => x.bare)) } }
    kept = (await room.built())?.subarray(32)
  } finally { await room.close() }
  // One room may count some megabytes too few or too many, for all of its programs. So three rooms are asked, and the middle one is taken: one that is
  // wrong, to either side, doesn't matter then. Once more where the program comes out of what was built before, because no compiler ran in that room.
  const one = async (built) => {
    const r = await _openRaw({ socket, v, files, same, built })
    try {
      const made = await r.compile(); if (!made.ok) throw new Error(`does not compile again (${made.end}) ${made.text || made.detail || ''}`.slice(0, 500))
      const proc = r.start({ memory: 256, outputBytes: 1000, cpuMs: 10000, wallMs: 20000 }); const goesOn = await level(proc); proc.write('21\n-4\n'); proc.end()
      const how = await proc.done; how.level = goesOn; if (how.end !== 'exit' || how.code !== 0) throw new Error(`ends with ${how.end} ${how.code ?? how.signal ?? ''} in another room`)
      return how
    } finally { await r.close() }
  }
  const rooms = [Math.max(...got.all.map((h) => h.whole))], bares = [Math.max(...got.all.map((h) => h.bare ?? 0))], rss = got.all.map((h) => h.rss), levels = [got.level], later = []
  for (let i = 0; i < 2; i++) { const how = await one(); rooms.push(how.whole); bares.push(how.bare ?? 0); rss.push(how.rss); levels.push(how.level) }
  if (kept) for (let i = 0; i < 3; i++) { later.push(await one(kept)); if (!i && Math.abs(later[0].whole - middle(rooms)) < 1 << 20) break }
  const { all, level: _, ...rest } = got, base = { held: middle(rooms), level: middle(levels.map((x) => x.held)), most: Math.max(...rooms, ...later.map((h) => h.whole)), rss: Math.max(...rss), bare: { held: middle(bares), level: middle(levels.map((x) => x.bare)) } }
  if (later.length > 1) base.again = { held: middle(later.map((h) => h.whole)), level: middle(later.map((h) => h.level.held)), most: base.most, rss: Math.max(...later.map((h) => h.rss)), bare: { held: middle(later.map((h) => h.bare ?? 0)), level: middle(later.map((h) => h.level.bare)) } }
  // These numbers move the limit of a program as well. Two that are so far apart are no measurement, and nobody should go by them.
  const far = Math.max(...rooms, ...later.map((h) => h.whole)) - Math.min(...rooms, ...later.map((h) => h.whole)); if (far > 32 << 20) return { why: `what the empty program holds differs by ${mb(far)} MB from room to room: ${rooms.map(mb).join(', ')}, built before ${later.map((h) => mb(h.whole)).join(', ')}` }
  return { ...rest, base, rooms, bares, later: later.map((h) => h.whole) }
}

// The lowest of five, in ms. The judge makes its limits by these: a slower server gives a program more time, not a worse verdict.
async function measure() {
  const room = await _openRaw({ socket, v: findVersion('c'), files: { 'main.c': SPEED } })
  try {
    const made = await room.compile(), got = { outside: Number(process.env.JUDGE_CALLS) || null }; if (!made.ok) throw new Error(made.text || made.detail)
    for (const what of ['compute', 'calls', 'lines']) {
      const all = []
      for (let i = 0; i < 5; i++) { const proc = room.start({ memory: 64, outputBytes: 1 << 20, cpuMs: 30000, wallMs: 60000 }); proc.write(what + '\n'); proc.end(); const how = await proc.done; if (how.end !== 'exit') throw new Error(`${what}: ${how.end} ${how.detail || ''}`); all.push(how.cpuMs) }
      got[what] = Math.min(...all)
    }
    return got
  } finally { await room.close() }
}

const works = [], startMs = {}, compileMs = {}, base = {}
let walls = null, open = false, bad = 0
all: for (const l of LANGUAGES) for (const v of quick ? l.versions.filter(there).slice(0, 1) : l.versions) {
  const name = `${l.id}/${v.id}`
  if (!there(v)) continue
  const got = await tryOut({ ...v, lang: l }).catch((e) => ({ why: `${e.message} ${e.detail || ''}`, wall: e.code === 'NO_ROOM' }))
  if (got.why) { bad++; say(`  ${name}: DOES NOT WORK. ${got.why}`); if (got.wall) { open = true; break all } continue }
  walls ||= got.walls; works.push(name); startMs[name] = got.startMs; compileMs[name] = got.compileMs; base[name] = got.base
  say(`  ${name}: works, a start ${got.startMs} ms, compiled in ${got.compileMs} ms with ${Math.round(got.compileMemory / 1048576)} MB, needs ${Math.round(got.base.held / 1048576)} MB for itself, goes on with ${mb(got.base.level)} (gVisor counts ${Math.round(got.base.rss / 1048576)}); in three rooms ${got.rooms.map(mb).join(', ')}, built before ${got.later.map(mb).join(', ') || 'none'}; without gVisor's pieces ${got.bares.map(mb).join(', ')}, then ${mb(got.base.bare.level)}`)
}
if (!walls || open) {
  keep({ version: 1, ready: false, why: 'The room could not be locked on this server, so no program runs.', mode, gvisor, at: new Date().toISOString() })
  say('NOT READY: the room could not be locked. Nothing will run. "judge-setup.sh look" says more.'); process.exit(2)
}
const speed = await measure().catch((e) => { say(`How fast the server is could not be measured: ${e.message} ${e.detail || ''}`); return old.speed || null })
if (speed) say(`In a room: 100 million rounds of computing ${speed.compute} ms, 100,000 system calls ${speed.calls} ms (outside ${speed.outside ?? '?'}), 30,000 lines one by one ${speed.lines} ms`)
keep({
  version: 1, ready: true, speed, mode, socket, gvisor, at: new Date().toISOString(), walls,
  works: quick ? [...new Set([...(old.works || []), ...works])] : works, startMs: { ...(quick ? old.startMs : {}), ...startMs }, compileMs: { ...(quick ? old.compileMs : {}), ...compileMs },
  base: { ...(quick ? old.base : {}), ...base },      // what the empty program of each version holds: it comes on top of every limit and is taken off what a visitor sees
})
say(`Every wall stands (${Object.keys(walls).join(', ')}). ${works.length} versions work${bad ? `, ${bad} do not` : ''}.`)
process.exit(quick && bad ? 2 : 0)
