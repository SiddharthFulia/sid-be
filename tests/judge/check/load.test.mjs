// What rooms leave for everything else on the server: its logs, its memory, its door. Needs a user who may read the journal.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { open } from '../../../services/judge/room.js'
import { empty, left, once, run, skip, wait } from '../room/help.mjs'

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

test('room after room in two lanes, each with a full memory: every one opens, and nobody pays for another', { skip }, async () => {
  const code = '#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main(void) { char *p = malloc(900 << 20); memset(p, 1, 900 << 20); puts("fine"); fflush(stdout); }'
  const bad = [], lane = async () => { for (let i = 0; i < 12; i++) { const r = await run({ lang: 'c', code, memory: 1000 }).catch((e) => ({ how: { end: `${e.code} ${e.detail}` } })); if (r.how?.end !== 'exit') bad.push(JSON.stringify(r.how ?? r.made)) } }
  const t = Date.now(); await Promise.all([lane(), lane()]); const last = Date.now(); const rest = await empty()
  console.log(`  24 rooms in ${last - t} ms, the last one was gone ${Date.now() - last} ms after close()`)
  assert.deepEqual(bad, []); assert.deepEqual(rest, [])
})
