// Takes the room and the compilers away while a program of a visitor runs, and looks at every place by itself that nothing is left.
// Only for a computer that is thrown away afterwards: it ends with the setup undone.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { homedir, userInfo } from 'node:os'
import { join } from 'node:path'
import { open, state } from '../../../services/judge/room.js'
import { empty, left, wait } from './help.mjs'

const there = state(); if (!there.ok) { console.log(there.why); process.exit(1) }
const system = there.mode === 'system', units = system ? '/etc/systemd/system' : join(homedir(), '.config/systemd/user'), bad = []
const room = await open({ lang: 'python', files: { 'main.py': 'while True: pass' } }); await room.compile()
const proc = room.start({ memory: 128, cpuMs: 60000, wallMs: 120000, onOut() {} })
await wait(300); if (!left().length) bad.push('no room was open, so this shows nothing')

console.log(execFileSync('bash', ['scripts/judge-setup.sh', 'undo'], { encoding: 'utf8' }).trim())
const how = await Promise.race([proc.done, wait(5000).then(() => ({ end: 'still waiting' }))])
if (how.end !== 'broken') bad.push(`the open room: ${how.end}`)
for (const line of await empty()) bad.push(`still runs: ${line}`)
for (const path of ['/opt/sid-judge', join(homedir(), '.sid-judge'), there.socket]) if (existsSync(path)) bad.push(`still there: ${path}`)
for (const dir of [units, join(units, 'sockets.target.wants')]) if (existsSync(dir)) for (const f of readdirSync(dir)) if (/sid-?judge/.test(f)) bad.push(`still there: ${join(dir, f)}`)
const env = { ...process.env, XDG_RUNTIME_DIR: `/run/user/${process.getuid()}` }
// Where the setup had switched on services without a login it switched that off again, and then systemd of this user ends with everything it knew.
const answers = () => system || spawnSync('pgrep', ['-u', String(process.getuid()), '-x', 'systemd']).status === 0
if (!system && !existsSync(join('/var/lib/systemd/linger', userInfo().username))) for (let i = 0; i < 50 && answers(); i++) await wait(200)
const asked = spawnSync('systemctl', [...(system ? [] : ['--user']), 'list-units', '--all', '--plain', '--no-legend', 'sid-judge*', 'sidjudge*'], { encoding: 'utf8', env })
if (asked.stdout.trim()) bad.push(`systemd still knows: ${asked.stdout.trim()}`)
if (asked.status && answers()) bad.push(`systemd does not answer: ${asked.stderr.trim()}`)
await wait(2100); if (state().ok) bad.push('the judge still thinks that programs can run')
for (const b of bad) console.log('WRONG ' + b)
console.log(bad.length ? `${bad.length} wrong` : 'Nothing is left, and the open room has ended.')
process.exit(bad.length ? 1 : 0)
