// What the tests of the room share. They need the room itself (scripts/judge-setup.sh install) and a Linux: elsewhere they are skipped.
// Where the room has to be there (JUDGE_TEST_MUST=1, as on GitHub) nothing is skipped: without a room every test is red.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { open, state } from '../../../services/judge/room.js'

export const there = state()
export const skip = there.ok || process.env.JUDGE_TEST_MUST ? false : there.why
export const wait = (ms) => new Promise((yes) => setTimeout(yes, ms))

/** One program from its text to its end. */
export async function run({ lang = 'python', version, code, files = {}, input = '', memory = 256, cpuMs = 5000, wallMs = 15000, outputBytes = 1 << 20, again = 0, signal }) {
  const { LANGUAGES } = await import('../../../services/judge/languages.js')
  const room = await open({ lang, version, files: { [LANGUAGES.find((l) => l.id === lang).file]: code, ...files }, signal })
  try {
    const made = await room.compile()
    if (!made.ok) return { made, how: null, out: '', room }
    const ends = []
    for (let i = 0; i <= again; i++) ends.push(await once(room, { input, memory, cpuMs, wallMs, outputBytes }))
    return { made, ...ends[0], ends, ready: room.ready }
  } finally { await room.close() }
}

// How exactly the memory of a program is known, measured on GitHub's computers on 1 January 2027. gVisor takes a piece of 8 MB for itself, one more or
// less in about one room of fifty, and the rest comes in pieces of 2 MB: 12 MB either way for C, C++, Rust, Go and Python (8 was the most seen), 16 for the
// large runtimes (11 was the most seen). Those also really hold more than the program asked for, until they sweep: 100 MB in JavaScript were 119 to 127 in
// sixteen programs, 50 MB were 60 to 64 and once 79. So up to 35 MB more is right for them. `v` is a version with the reserve of its language.
const wide = (v) => (v.reserve <= 16 ? 12 : 16) << 20
export const near = (bytes, mb, v) => bytes >= (mb << 20) - wide(v) && bytes <= (mb << 20) + (mb && v.reserve > 16 ? 35 << 20 : wide(v))
export const versionOf = (lang, id) => ({ reserve: lang.reserve, ...lang.versions.find((v) => v.id === id) })

/** One more run in an open room. */
export async function once(room, { input = '', memory = 256, cpuMs = 5000, wallMs = 15000, outputBytes = 1 << 20 } = {}) {
  const parts = []
  const proc = room.start({ memory, cpuMs, wallMs, outputBytes, onOut: (b) => parts.push(Buffer.from(b)) })
  proc.write(input); proc.end()
  const how = await proc.done
  return { how, out: Buffer.concat(parts).toString('utf8') }
}

/** Processes of rooms on this computer: everything in the group that systemd keeps for them, whatever it calls itself, and what looks like one elsewhere. */
export function left() {
  const all = []
  const look = (dir) => {
    // Only a folder that is gone is empty. One that may not be looked at is not: that is told as something left.
    let names = [], pids = ''; try { names = readdirSync(dir, { withFileTypes: true }); pids = readFileSync(join(dir, 'cgroup.procs'), 'utf8') } catch (e) { if (e.code !== 'ENOENT' && e.code !== 'ENODEV') all.push(e.message); return }
    for (const pid of pids.split('\n').filter(Boolean)) all.push(`${pid} in ${dir}`)
    for (const d of names) if (d.isDirectory()) look(join(dir, d.name))
  }
  const uid = process.getuid()
  for (const dir of ['/sys/fs/cgroup/sidjudge.slice', `/sys/fs/cgroup/user.slice/user-${uid}.slice/user@${uid}.service/sidjudge.slice`]) try { look(dir) } catch (e) { if (e.code !== 'ENOENT' && e.code !== 'ENODEV') all.push(e.message) }      // gone while it was read
  try { return [...all, ...execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' }).split('\n').filter((l) => /gvisor\/runsc|runsc-sandbox|runsc-gofer|gvisor_sentry|bin\/warden\.py|bwrap --unshare/.test(l))] } catch { return ['ps does not work'] }
}
export async function empty(ms = 4000) { const until = Date.now() + ms; while (left().length && Date.now() < until) await wait(50); return left() }
