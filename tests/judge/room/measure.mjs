// How exactly the room measures: the same program many times, alone and with others beside it; memory; many tests in one process.
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { cpus, homedir } from 'node:os'
import { join } from 'node:path'
import { _openRaw, state } from '../../../services/judge/room.js'
import { findVersion } from '../../../services/judge/languages.js'
import { once } from './help.mjs'
import { PROGRAMS } from './programs.mjs'

const there = state(); if (!there.ok) { console.log(there.why); process.exit(1) }
const home = process.env.JUDGE_HOME || (there.mode === 'system' ? '/opt/sid-judge' : join(homedir(), '.sid-judge')), mb = (n) => (n / 1048576).toFixed(1)
const stat = (a) => { const s = [...a].sort((x, y) => x - y); return `${s[0].toFixed(0)} … ${s[s.length >> 1].toFixed(0)} … ${s.at(-1).toFixed(0)}` }
const make = async (lang, code, more = {}) => {
  const v = findVersion(lang), t = performance.now(), room = await _openRaw({ socket: there.socket, v, files: { [v.lang.file]: code }, ...more })
  const opened = performance.now() - t, made = await room.compile(); if (!made.ok) throw new Error(made.text || made.detail)
  return Object.assign(room, { opened, made })
}
console.log(`${cpus().length} cores, ${there.mode}, kernel ${readFileSync('/proc/version', 'utf8').split(' ')[2]}`)

const programs = {
  'pure computing': ['cpp', PROGRAMS.cpp, { input: 'compute 200000000\n' }],
  'much memory, far jumps': ['cpp', '#include <bits/stdc++.h>\nint main() { std::vector<unsigned> v(20000000); std::iota(v.begin(), v.end(), 0u); unsigned x = 1, s = 0; for (int i = 0; i < 20000000; i++) { x = x * 1664525u + 1013904223u; s += v[x % v.size()]++; } std::cout << s; }', {}],
  'many allocations': ['cpp', '#include <bits/stdc++.h>\nint main() { std::map<int, std::string> m; for (int i = 0; i < 400000; i++) m[i * 7919 % 400009] = std::string(40, 65 + i % 26); std::cout << m.size(); }', {}],
  'large input, line by line': ['cpp', PROGRAMS.cpp, { input: 'sum\n' + '123456 7890 12 345\n'.repeat(300000) }],
  'output with endl': ['cpp', '#include <iostream>\nint main() { for (int i = 0; i < 100000; i++) std::cout << i << std::endl; }', {}],
  'Python': ['python', PROGRAMS.python, { input: 'compute 1000000\n' }],
  ...(there.languages.java ? { 'Java': ['java', PROGRAMS.java, { input: 'compute 200000000\n' }] } : {}),
}
console.log('\nten times in a row, processor time in ms: lowest … middle … highest')
for (const [name, [lang, code, how]] of Object.entries(programs)) {
  const ten = async (room, n = 10) => { const a = []; for (let i = 0; i < n; i++) { const { how: h } = await once(room, { ...how, cpuMs: 20000, wallMs: 40000, outputBytes: 1 << 22 }); if (h.end !== 'exit') console.log('  WRONG', JSON.stringify(h)); a.push(h) } return a }
  const room = await make(lang, code), alone = await ten(room)
  const second = await make(lang, code), [a] = await Promise.all([ten(room), ten(second)])
  await room.close(); await second.close()
  const loose = await make(lang, code, { pin: false }), free = await ten(loose); await loose.close()
  console.log(`  ${name.padEnd(28)} alone ${stat(alone.map((h) => h.cpuMs)).padEnd(22)} a second room beside it ${stat(a.map((h) => h.cpuMs)).padEnd(22)} not tied to a core ${stat(free.map((h) => h.cpuMs)).padEnd(22)} wall alone ${stat(alone.map((h) => h.wallMs))}, not tied ${stat(free.map((h) => h.wallMs))}; ${mb(Math.max(...alone.map((h) => h.memory)))} MB`)
}

console.log('\nmemory: what the program takes, and what is measured (the kernel of the server / the program itself)')
const taker = await make('c', '#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main(void) { int n, times; scanf("%d %d", &n, &times); while (times--) { char *p = malloc((size_t)n << 20); memset(p, 1, (size_t)n << 20); if (times) free(p); } puts("fine"); }')
for (const [n, times] of [[1, 1], [10, 1], [50, 1], [100, 1], [200, 1], [240, 1], [250, 1], [200, 20], [10, 1], [1, 1]]) {
  const { how } = await once(taker, { input: `${n} ${times}`, cpuMs: 20000, wallMs: 40000 })
  console.log(`  ${n} MB${times > 1 ? ` taken and given back ${times} times` : ''}: ${how.end}, ${mb(how.memory)} / ${mb(how.rss)} MB, ${how.cpuMs} ms`)
}
await taker.close()

console.log('\nmany tests in one process: 300 tests, then one that is too slow')
const many = await make('cpp', '#include <iostream>\nint main() { long n; while (std::cin >> n) { volatile unsigned x = 0; for (long i = 0; i < n; i++) x = x + 1; std::cout << n << std::endl; } }')
{
  let heard; const proc = many.start({ memory: 256, cpuMs: 1000, wallMs: 3000, outputBytes: 1000, onOut: () => heard?.() }), laps = [], t = performance.now()
  for (let i = 0; i < 300; i++) { const got = new Promise((yes) => { heard = yes }); proc.write('1000000\n'); await got; laps.push(await proc.lap({ cpuMs: 1000, wallMs: 3000 })) }
  const all = performance.now() - t; proc.write('100000000000\n'); const how = await proc.done
  console.log(`  a test ${stat(laps.slice(1).map((l) => l.cpuMs * 1000))} µs processor, all in ${all.toFixed(0)} ms; the slow one: ${how.end} after ${how.cpuMs} ms`)
  if (how.end !== 'time' || laps.length !== 300) process.exitCode = 1
}
{ const t = performance.now(), a = []; for (let i = 0; i < 60; i++) a.push((await once(many, { input: '1\n' })).how); const all = performance.now() - t; console.log(`  60 tests with a process each: ${stat(a.map((h) => h.cpuMs * 1000))} µs processor, ${(all / 60).toFixed(1)} ms each with everything`) }
await many.close()

console.log('\ndeep recursion')
for (const [lang, code] of [['cpp', '#include <iostream>\nint f(int n) { volatile char a[100]; a[n % 100] = 1; return n ? f(n - 1) + a[n % 100] : 0; }\nint main() { std::cout << f(1000000) << std::endl; }'], ['python', 'import sys\nsys.setrecursionlimit(10**7)\ndef f(n): return n and f(n - 1) + 1\nprint(f(200000))'],
  ['js', 'const f = (n) => n ? f(n - 1) + 1 : 0; console.log(f(200000))'], ['java', 'public class Main { static int f(int n) { return n == 0 ? 0 : f(n - 1) + 1; } public static void main(String[] a) { System.out.println(f(300000)); } }']]) {
  if (!there.languages[lang]) continue
  const room = await make(lang, code), { how, out } = await once(room); await room.close()
  console.log(`  ${lang}: ${how.end} ${how.signal || how.code}, ${out.trim()}, ${mb(how.memory)} MB, ${how.cpuMs} ms ${how.stderr.slice(-200)}`)
}

console.log('\nother ways to start gVisor: opening, compiling (wall ms), 100000 lines with endl (cpu ms)')
writeFileSync(join(home, 'measure'), '')      // the warden takes these three options only while this file is there, and the setup doesn't finish with it
process.on('exit', () => rmSync(join(home, 'measure'), { force: true }))
for (const flags of [[], ['--directfs=true'], ['--overlay2=all:memory'], ['--file-access=shared']]) {
  const row = []
  for (const lang of ['cpp', 'python', 'java', 'ts'].filter((l) => there.languages[l])) {
    const code = lang === 'cpp' ? '#include <bits/stdc++.h>\nint main() { for (int i = 0; i < 100000; i++) std::cout << i << std::endl; }' : PROGRAMS[lang]
    try { const room = await make(lang, code, { flags }), { how } = await once(room, { input: 'hello\n', outputBytes: 1 << 22 }); await room.close(); row.push(`${lang} ${room.opened.toFixed(0)}, ${room.made.ms.toFixed(0)}, ${how.cpuMs}`) } catch (e) { row.push(`${lang} ${e.message} ${e.detail || ''}`.slice(0, 200)) }
  }
  console.log(`  ${(flags[0] || 'as it is').padEnd(24)} ${row.join(' · ')}`)
}
