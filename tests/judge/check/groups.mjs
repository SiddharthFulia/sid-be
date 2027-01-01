// What the kernel keeps about the rooms, in the groups that systemd and the warden make for them. With sudo a room is another user, and its groups can be
// closed to everybody else: so it is asked as root there. What can't be read is an error, or a test would take "I can't see it" for "nothing is there".
import { spawnSync } from 'node:child_process'
import { there } from '../room/help.mjs'

/** The groups of rooms that are there, whether anything runs in them or not. */
export const folders = () => [...new Set(inGroups('cgroup.events').map(([f]) => f.slice(0, f.lastIndexOf('/'))).filter((f) => /sid-judge@[^/]*$/.test(f)))]

/** Every line of the files with this name in all groups of rooms: [[file, line]]. */
export function inGroups(name) {
  const find = ['find', '/sys/fs/cgroup', '-path', '*sidjudge.slice*', '-name', name, '-exec', 'grep', '-H', '', '{}', '+']
  const [word, ...args] = there.mode === 'system' ? ['sudo', '-n', ...find] : find
  const r = spawnSync(word, args, { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } })
  if (r.error) throw r.error
  // A group can go while it is read, and what belongs to somebody else doesn't matter here.
  const bad = r.stderr.split('\n').filter((x) => x.includes('sidjudge') && !/No such file or directory|No such device/.test(x))
  if (bad.length) throw new Error(`the groups of the rooms could not be read: ${bad[0]}`)
  return r.stdout.split('\n').filter(Boolean).map((x) => [x.slice(0, x.indexOf(':')), x.slice(x.indexOf(':') + 1)])
}
