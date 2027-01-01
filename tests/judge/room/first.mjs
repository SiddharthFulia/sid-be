// Does a room open at all? For the first, short job on GitHub: says everything gVisor, bubblewrap and the service say, with the exact call.
// If it doesn't open, one thing after the other is taken out of the call and of the service, to see which one it is. That only happens on a
// computer for tests (JUDGE_TEST_BREAK=1), nothing of a visitor ever runs there, and everything is put back.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir, userInfo } from 'node:os'
import { join } from 'node:path'
import { LANGUAGES } from '../../../services/judge/languages.js'
import { _openRaw } from '../../../services/judge/room.js'

const system = existsSync('/opt/sid-judge/mode'), home = system ? '/opt/sid-judge' : join(homedir(), '.sid-judge'), { uid } = userInfo()
const socket = system ? '/run/sid-judge.sock' : `/run/user/${uid}/sid-judge.sock`, v = { ...LANGUAGES[0].versions[0], lang: LANGUAGES[0] }
const look = async () => { try { const room = await _openRaw({ socket, v, files: {}, talk: true }); await room.close(); return { ok: true, seen: room.ready.seen } } catch (e) { return { ok: false, why: `${e.message} ${e.detail || ''}`, log: e.log } } }

const first = await look()
if (first.ok) console.log(`A room opens. In it: ${first.seen}`)
else console.log(`No room opens. ${first.why}\n${first.log || 'gVisor said nothing.'}`)
if (!process.env.JUDGE_TEST_BREAK) process.exit(first.ok ? 0 : 1)

const warden = join(home, 'bin/warden.py'), script = readFileSync(warden, 'utf8'), unit = readFileSync(join(home, 'units/sid-judge@.service'), 'utf8')
const place = system ? '/etc/systemd/system/sid-judge@.service' : join(homedir(), '.config/systemd/user/sid-judge@.service')
const env = { ...process.env, XDG_RUNTIME_DIR: `/run/user/${uid}` }
function service(text) {
  const f = join(tmpdir(), `judge-unit-${process.pid}`); writeFileSync(f, text)
  if (system) { execFileSync('sudo', ['-n', 'cp', f, place]); execFileSync('sudo', ['-n', 'systemctl', 'daemon-reload']) } else { writeFileSync(place, text); execFileSync('systemctl', ['--user', 'daemon-reload'], { env }) }
}
const without = (...names) => unit.split('\n').filter((l) => !names.some((n) => l.startsWith(n))).join('\n')
const same = (s) => s
// When it opens: which further locks does the service bear? They are only tried here; one that holds in both ways comes into the setup.
const more = (...lines) => [lines.join(' '), unit.trimEnd() + '\n' + lines.join('\n') + '\n', same]
const tries = first.ok ? [
  more('RestrictAddressFamilies=AF_UNIX AF_NETLINK'), more('RestrictAddressFamilies=AF_UNIX'), more('RestrictSUIDSGID=yes'), more('ProtectHostname=yes'), more('ProtectKernelLogs=yes'),
  more('ProtectProc=invisible'), more('ProtectKernelTunables=yes'), more('CapabilityBoundingSet='), more('PrivateDevices=yes'), more('UMask=0077'), more('IPAddressDeny=any'), more('LimitMSGQUEUE=0'), more('KeyringMode=private'),
] : [
  ['the service without its list of refused system calls', without('SystemCall'), same],
  ['the service without LockPersonality and RestrictRealtime', without('LockPersonality', 'RestrictRealtime'), same],
  ['the service without folders and network of its own', without('Private', 'Protect', 'Inaccessible', 'BindReadOnly'), same],
  ['the service with limits for memory, processes and files only', without('SystemCall', 'LockPersonality', 'RestrictRealtime', 'Private', 'Protect', 'Inaccessible', 'BindReadOnly', 'NoNewPrivileges', 'DynamicUser'), same],
  ['gVisor reads files itself (directfs)', unit, (s) => s.replace('--directfs=false', '--directfs=true')],
  ['bubblewrap without a cgroup namespace', unit, (s) => s.replace("'--unshare-cgroup',", '')],
  ['bubblewrap as a plain user without capabilities', unit, (s) => s.replace("'--uid', '0', '--gid', '0', '--cap-add', 'ALL',", '')],
  ['not tied to its cores', unit, (s) => s.replace('os.sched_setaffinity(0, cores)', 'pass')],
]
try {
  for (const [name, text, change] of tries) {
    service(text); writeFileSync(warden, change(script))
    const got = await look()
    console.log(`TRIED ${name}: ${got.ok ? 'OPENS. ' + got.seen : 'no. ' + got.why.slice(0, 400)}`)
  }
} finally { service(unit); writeFileSync(warden, script) }
process.exit(first.ok ? 0 : 1)
