// What a room leaves in the kernel after it has ended. Every room has groups of its own there. A group that stays is empty and does nothing, but it holds
// some memory of the kernel until the server starts anew, and a server has room after room for months.
// JUDGE_CHECK_TIMES=10: ten times as many rooms.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from '../../../services/judge/room.js'
import { empty, once, run, skip, wait } from '../room/help.mjs'
import { folders, inGroups } from './groups.mjs'

const groups = () => Number(/^memory\s+\d+\s+(\d+)/m.exec(readFileSync('/proc/cgroups', 'utf8'))[1])
const kernel = () => ['SUnreclaim', 'Percpu'].reduce((n, k) => n + Number(new RegExp(`^${k}:\\s+(\\d+)`, 'm').exec(readFileSync('/proc/meminfo', 'utf8'))[1]), 0)
const FULL = '#include <stdlib.h>\n#include <string.h>\nint main(void) { char *p = malloc(700 << 20); memset(p, 1, 700 << 20); for (;;); }'

const TIMES = Number(process.env.JUDGE_CHECK_TIMES) || 1
const HOW = {
  'after its program has ended': [60, () => run({ code: 'pass' })],
  'while its program computes': [40, async () => {
    const room = await open({ lang: 'python', files: { 'main.py': 'while True: pass' } })
    try { assert.ok((await room.compile()).ok); const ends = once(room); await wait(40); await room.close(); await ends } finally { await room.close() }
  }],
  'while its program holds 700 MB': [20, async () => {
    const room = await open({ lang: 'c', files: { 'main.c': FULL } })
    try { assert.ok((await room.compile()).ok); const ends = once(room, { memory: 900 }); await wait(400); await room.close(); await ends } finally { await room.close() }
  }],
}
for (const [when, [few, work]] of Object.entries(HOW)) for (const times of [few * TIMES]) test(`a room is closed ${when}, ${times} times: nothing of it stays in the kernel's groups`, { skip }, async () => {
  assert.deepEqual(await empty(), []); await wait(500)
  const old = new Set(folders()), was = [groups(), kernel()]
  const there = await open({ lang: 'python', files: { 'main.py': '' } })
  try { assert.equal(folders().filter((x) => !old.has(x)).length, 1, 'a room that is open is seen') } finally { await there.close() }
  for (let i = 0; i < times; i++) await work()
  assert.deepEqual(await empty(), []); await wait(3000)
  const stay = folders().filter((x) => !old.has(x)), now = [groups(), kernel()]
  console.log(`  ${stay.length} of ${times} rooms still have their groups; the kernel counts ${now[0] - was[0]} groups and ${now[1] - was[1]} kB of its own memory more than before`)
  if (stay.length) for (const file of ['cgroup.events', 'cgroup.procs', 'memory.current']) for (const [f, line] of inGroups(file)) if (stay.some((x) => f.startsWith(x + '/'))) console.log(`    ${f}: ${line}`)
  assert.deepEqual(stay.map((x) => x.split('/').at(-1)), [])
})
