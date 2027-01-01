// What rooms leave for everything else on the server: its logs, its memory, its door. Needs a user who may read the journal.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { open } from '../../../services/judge/room.js'
import { empty, left, once, run, skip, wait } from '../room/help.mjs'
import { folders, inGroups } from './groups.mjs'

const journal = (since, ...only) => execFileSync('journalctl', ['--no-pager', '-o', 'short', '--since', `@${since}`, ...only], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter((x) => x && !x.startsWith('-- '))
const now = () => Math.floor(Date.now() / 1000)

test('takes too much memory, again and again: the log of the kernel stays small', { skip }, async () => {
  const room = await open({ lang: 'c', files: { 'main.c': '#include <stdlib.h>\n#include <string.h>\n#include <unistd.h>\nint main(void) { for (int i = 0; i < 25; i++) if (!fork()) { pause(); _exit(0); } for (;;) { char *p = malloc(64 << 20); if (p) memset(p, 1, 64 << 20); } }' } })
  const since = now(), ends = []
  try { assert.ok((await room.compile()).ok); for (let i = 0; i < 10; i++) ends.push((await once(room)).how.end) } finally { await room.close() }
  await wait(1500)
  const rows = journal(since, '-k'), bytes = rows.reduce((n, x) => n + x.length + 1, 0)
  console.log(`  10 programs over their memory: ${rows.length} lines, ${bytes} bytes in the kernel's log`); for (const x of rows.slice(0, 6)) console.log('    ' + x.slice(0, 160))
  assert.ok(ends.every((x) => x === 'memory'), ends.join(' ')); assert.ok(rows.length <= 200, `${rows.length} lines for 10 programs`)
})

test('one empty room: a few lines in the journal', { skip }, async () => {
  const since = now(); for (let i = 0; i < 10; i++) await run({ code: 'pass' })
  await empty(); await wait(1000)
  const rows = journal(since).filter((x) => /sid-?judge|runsc|bwrap/.test(x)), bytes = rows.reduce((n, x) => n + x.length + 1, 0)
  console.log(`  10 rooms: ${rows.length} lines, ${bytes} bytes`); for (const x of rows.slice(0, 6)) console.log('    ' + x.slice(0, 200))
  assert.ok(rows.length <= 100, String(rows.length))
})

test('the whole server runs out of memory: the kernel takes a room first, not the website', { skip }, async () => {
  const room = await open({ lang: 'python', files: { 'main.py': '' } })
  try {
    const own = Number(readFileSync('/proc/self/oom_score_adj', 'utf8')), rows = left().map((x) => x.trim().split(' ')).map(([pid, name]) => [name, Number(readFileSync(`/proc/${pid}/oom_score_adj`, 'utf8'))])
    console.log(`  this process ${own}, the room ${JSON.stringify(rows)}`); assert.ok(rows.length)
    for (const [name, n] of rows) assert.ok(n >= own + 400, `${name} ${n}`)
  } finally { await room.close() }
})

// What the server itself has left, looked at every few milliseconds while the rooms do their worst.
const free = () => Number(readFileSync('/proc/meminfo', 'utf8').match(/^MemAvailable:\s+(\d+) kB$/m)[1]) / 1024
const peaksOf = (old) => inGroups('memory.peak').filter(([f]) => f.endsWith('/room/memory.peak') && !old.some((x) => f.startsWith(x + '/'))).map(([, n]) => Number(n) / 1048576)     // old: groups of rooms before
async function watched(work) {
  const before = free(); let least = before, late = 0, at = performance.now()
  const timer = setInterval(() => { const now = performance.now(); late = Math.max(late, now - at - 5); at = now; least = Math.min(least, free()) }, 5)
  try { return { got: await work(), took: before - least, late } } finally { clearInterval(timer) }
}
const JUMPS = '#include <stdlib.h>\n#include <string.h>\nint main(void) { for (;;) { char *p = malloc(200 << 20); if (p) memset(p, 1, 200 << 20); } }'
const MANY = '#include <stdlib.h>\n#include <string.h>\n#include <unistd.h>\nint main(void) { for (int i = 0; i < 29; i++) if (!fork()) break; for (;;) { char *p = malloc(20 << 20); if (p) memset(p, 1, 20 << 20); } }'

for (const [name, code] of [['in jumps of 200 MB', JUMPS], ['in thirty processes at once', MANY]]) test(`takes memory ${name}, in two rooms at the same time: the server keeps nearly all of its own`, { skip }, async () => {
  assert.deepEqual(await empty(), []); const since = now(), MEMORY = 256, old = folders()
  const rooms = await Promise.all([1, 2].map(() => open({ lang: 'c', files: { 'main.c': code } })))
  try {
    for (const r of rooms) assert.ok((await r.compile()).ok)
    const { got, took, late } = await watched(() => Promise.all(rooms.map(async (r) => { const ends = []; for (let i = 0; i < 6; i++) ends.push((await once(r, { memory: MEMORY })).how); return ends })))
    const peaks = peaksOf(old), ends = got.flat()
    console.log(`  ends: ${ends.map((x) => x.end).join(' ')} · ${Math.round(Math.max(...ends.map((x) => x.wallMs)))} ms at most · the server had ${Math.round(took)} MB less for a moment · a timer outside came ${Math.round(late)} ms late at most · peaks of the rooms: ${peaks.map(Math.round).join(', ')} MB`)
    assert.ok(ends.every((x) => x.end === 'memory'), ends.map((x) => x.end).join(' '))
    // The limit, 128 MB behind it, and what gVisor and the compiler hold themselves.
    if (peaks.length !== 2) for (const file of ['cgroup.events', 'cgroup.procs']) for (const [f, line] of inGroups(file)) console.log(`    ${f}: ${line}`)
    assert.equal(peaks.length, 2); for (const p of peaks) assert.ok(p < MEMORY + 128 + 300, `${p} MB in one room`)
    assert.ok(took < 2 * (MEMORY + 128 + 300) + 200, `${took} MB`); assert.ok(late < 1000, `${late} ms`)
  } finally { for (const r of rooms) await r.close() }
  await wait(1500)
  // The kernel never had to choose among all processes of the server, only inside the group of a room.
  assert.deepEqual(journal(since, '-k').filter((x) => /Out of memory: Killed|constraint=CONSTRAINT_NONE/.test(x)), [])
})

test('room after room in two lanes, each with a full memory: every one opens, and nobody pays for another', { skip }, async () => {
  const code = '#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main(void) { char *p = malloc(900 << 20); memset(p, 1, 900 << 20); puts("fine"); fflush(stdout); }'
  const bad = [], lane = async () => { for (let i = 0; i < 12; i++) { const r = await run({ lang: 'c', code, memory: 1000 }).catch((e) => ({ how: { end: `${e.code} ${e.detail}` } })); if (r.how?.end !== 'exit') bad.push(JSON.stringify(r.how ?? r.made)) } }
  const t = Date.now(); await Promise.all([lane(), lane()]); const last = Date.now(); const rest = await empty()
  console.log(`  24 rooms in ${last - t} ms, the last one was gone ${Date.now() - last} ms after close()`)
  assert.deepEqual(bad, []); assert.deepEqual(rest, [])
})

// What counts for a program is the smaller one of processor time and clock time. So a limit must not last longer for whoever is busy in many places,
// and the judge has to hear of all the time that was used: that is what a visitor has each day.
test('busy in eight processes at once: ended when the clock says so, on two cores and no more, and all of its time is told to the judge', { skip }, async () => {
  const LIMIT = 1500, cores = availableParallelism() < 4 ? availableParallelism() : 2
  const { how } = await run({ lang: 'c', code: '#include <unistd.h>\nint main(void) { for (int i = 0; i < 7; i++) if (!fork()) break; for (volatile long n = 0;; n++) ; }', cpuMs: LIMIT, wallMs: 20000 })
  console.log(`  ${how.end}: ${how.cpuMs} ms count, ${how.wallMs} ms by the clock, ${how.totalCpuMs} ms of the processor`)
  assert.equal(how.end, 'time'); assert.ok(how.cpuMs <= how.wallMs + 1); assert.ok(how.wallMs < LIMIT + 500, `${how.wallMs} ms`)
  assert.ok(how.totalCpuMs > (cores > 1 ? 1.5 : 0.8) * how.wallMs, `only ${how.totalCpuMs} ms are told`); assert.ok(how.totalCpuMs < (cores + 0.3) * how.wallMs + 100, `${how.totalCpuMs} ms: on more than ${cores} cores`)
})

// What a program holds is told from its own memory alone. Things that are kept for it elsewhere, like what stands in a pipe that nobody reads, are in no
// number a visitor sees. They still have to count against the room.
const PIPES = '#include <fcntl.h>\n#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\nstatic char b[65536];\nint main(void) { memset(b, 1, sizeof b); for (int i = 0; i < 23; i++) if (!fork()) break; for (;;) { int f[2]; if (pipe(f)) continue; fcntl(f[1], F_SETFL, O_NONBLOCK); while (write(f[1], b, sizeof b) > 0); } }'
test('fills pipes that nobody reads, in two rooms at the same time: the room holds it, its memory is full long before its time is up, and the next program runs', { skip }, async () => {
  assert.deepEqual(await empty(), []); const MEMORY = 64, since = now(), old = folders()
  const rooms = await Promise.all([1, 2].map(() => open({ lang: 'c', files: { 'main.c': PIPES } })))
  try {
    for (const r of rooms) assert.ok((await r.compile()).ok)
    const { got, took, late } = await watched(() => Promise.all(rooms.map(async (r) => [(await once(r, { memory: MEMORY, cpuMs: 3000, wallMs: 9000 })).how, (await once(r, { memory: MEMORY, cpuMs: 3000, wallMs: 9000 })).how])))
    const peaks = peaksOf(old), ends = got.flat()
    console.log(`  ends: ${ends.map((x) => `${x.end} after ${Math.round(x.wallMs)} ms with ${(x.memory / 1048576).toFixed(1)} MB told`).join(' · ')} · the server had ${Math.round(took)} MB less for a moment · a timer outside came ${Math.round(late)} ms late at most · peaks of the rooms: ${peaks.map(Math.round).join(', ')} MB`)
    for (const x of ends) { assert.equal(x.end, 'memory', JSON.stringify(x)); assert.ok(x.wallMs < 5000, `${x.wallMs} ms`) }
    for (const p of peaks) assert.ok(p < MEMORY + 128 + 300, `${p} MB in one room`)
    assert.ok(took < 2 * (MEMORY + 128 + 300) + 200, `${took} MB`); assert.ok(late < 1000, `${late} ms`)
  } finally { for (const r of rooms) await r.close() }
  const after = await run({ code: 'print("fine")' }); assert.equal(after.out, 'fine\n'); assert.deepEqual(await empty(), [])
  assert.deepEqual(journal(since, '-k').filter((x) => /Out of memory: Killed|constraint=CONSTRAINT_NONE/.test(x)), [])
})
