// How exactly the room measures: the same program many times, alone and with others beside it; memory; many tests in one process.
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { _openRaw, state } from '../../../services/judge/room.js'
import { findVersion } from '../../../services/judge/languages.js'
import { once } from './help.mjs'
import { PROGRAMS } from './programs.mjs'

const there = state(); if (!there.ok) { console.log(there.why); process.exit(1) }
const home = process.env.JUDGE_HOME || (there.mode === 'system' ? '/opt/sid-judge' : join(homedir(), '.sid-judge')), mb = (n) => (n / 1048576).toFixed(1)
const stat = (a) => { const s = [...a].sort((x, y) => x - y); return `${s[0].toFixed(0)} … ${s[s.length >> 1].toFixed(0)} … ${s.at(-1).toFixed(0)}` }
const make = async (lang, code, more = {}) => {
  const found = findVersion(lang), v = { ...found, base: there.base[`${lang}/${found.id}`] }, t = performance.now(), room = await _openRaw({ socket: there.socket, v, files: { [v.lang.file]: code }, flags: [], ...more })
  const opened = performance.now() - t, made = await room.compile(); if (!made.ok) throw new Error(made.text || made.detail)
  return Object.assign(room, { opened, made })
}
// Everything here runs while the room is set to measuring: then the warden takes other ways to start gVisor and says what gVisor itself needed.
writeFileSync(join(home, 'measure'), ''); process.on('exit', () => rmSync(join(home, 'measure'), { force: true }))
const server = process.argv[2] === 'server'
const first = (file) => { try { return readFileSync(file, 'utf8').trim() } catch { return '?' } }
console.log(`${availableParallelism()} cores, ${there.mode}, kernel ${first('/proc/version').split(' ')[2]}, processor part ${/CPU part\s*:\s*(\S+)/.exec(first('/proc/cpuinfo'))?.[1]}, large pages ${first('/sys/kernel/mm/transparent_hugepage/enabled')}, meltdown: ${first('/sys/devices/system/cpu/vulnerabilities/meltdown')}, spectre: ${first('/sys/devices/system/cpu/vulnerabilities/spectre_v2')}`)

// The same text by the compiler of this computer, without any room: what the walls cost. Nothing of a visitor, only the programs of this file.
const dir = mkdtempSync(join(tmpdir(), 'judge-')); process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
function outside(lang, code, { input = '' }) {
  if (lang !== 'cpp') return ''
  writeFileSync(join(dir, 'x.cpp'), code); writeFileSync(join(dir, 'in'), input)
  const made = spawnSync('g++', ['-std=gnu++17', '-O2', '-static', '-w', '-o', join(dir, 'x'), join(dir, 'x.cpp')]); if (made.status !== 0) return 'outside: no compiler'
  const a = []; for (let i = 0; i < 3; i++) { const r = spawnSync('bash', ['-c', 'TIMEFORMAT="%U %S"; time "$0/x" < "$0/in" | cat > /dev/null', dir], { encoding: 'utf8', timeout: 20000 }); const [u, s] = r.stderr.trim().split(' ').map(Number); a.push((u + s) * 1000) }
  return `outside ${stat(a)}`
}

const programs = {
  'pure computing': ['cpp', PROGRAMS.cpp, { input: 'compute 200000000\n' }],
  'much memory, far jumps': ['cpp', '#include <bits/stdc++.h>\nint main() { std::vector<unsigned> v(20000000); std::iota(v.begin(), v.end(), 0u); unsigned x = 1, s = 0; for (int i = 0; i < 20000000; i++) { x = x * 1664525u + 1013904223u; s += v[x % v.size()]++; } std::cout << s; }', {}],
  'many allocations': ['cpp', '#include <bits/stdc++.h>\nint main() { std::map<int, std::string> m; for (long long i = 0; i < 400000; i++) m[i * 7919 % 400009] = std::string(40, 65 + i % 26); std::cout << m.size(); }', {}],
  'large input, line by line': ['cpp', PROGRAMS.cpp, { input: 'sum\n' + '123456 7890 12 345\n'.repeat(300000) }],
  'nothing but system calls': ['cpp', '#include <unistd.h>\n#include <sys/syscall.h>\n#include <cstdio>\nint main() { long s = 0; for (int i = 0; i < 100000; i++) s += syscall(SYS_getppid) >= 0; printf("%ld", s); }', {}],
  'new memory, piece by piece': ['cpp', '#include <sys/mman.h>\n#include <cstdio>\nint main() { int s = 0; for (int k = 0; k < 20; k++) { char *p = (char *) mmap(0, 1 << 24, 3, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0); madvise(p, 1 << 24, MADV_NOHUGEPAGE); for (int i = 0; i < 1 << 24; i += 4096) p[i] = 1, s++; munmap(p, 1 << 24); } printf("%d", s); }', {}],
  '30,000 lines, endl': ['cpp', '#include <iostream>\nint main() { for (int i = 0; i < 30000; i++) std::cout << i << std::endl; }', {}],
  'Python': ['python', PROGRAMS.python, { input: 'compute 1000000\n' }],
  ...(there.languages.java ? { 'Java': ['java', PROGRAMS.java, { input: 'compute 200000000\n' }], '30,000 lines, Java': ['java', 'public class Main { public static void main(String[] a) { for (int i = 0; i < 30000; i++) System.out.println(i); } }', {}] } : {}),
  ...(there.languages.js ? { '30,000 lines, JavaScript': ['js', 'for (let i = 0; i < 30000; i++) console.log(i)', {}] } : {}),
  ...(there.languages.go ? { '30,000 lines, Go': ['go', 'package main\nimport "fmt"\nfunc main() { for i := 0; i < 30000; i++ { fmt.Println(i) } }', {}] } : {}),
}
// "shown" is what counts for a program: the smaller one of processor time and clock time.
console.log(`\n${server ? 'everything on two cores, as on the server; ' : ''}in ms: lowest … middle … highest of what is shown (middle: processor, clock, gVisor's own part, writes)`)
const WAYS = server ? { 'two cores': { pin: [0, 1] }, 'one core': { pin: [0] } } : { 'two cores': {}, 'one core': { pin: [3] } }, TIMES = server ? 5 : 8
for (const [name, [lang, code, how]] of Object.entries(programs)) {
  const mid = (a, f) => { const s = a.map(f).sort((x, y) => x - y); return s[s.length >> 1] ?? 0 }
  const row = (a) => a.length ? `${stat(a.map((h) => h.cpuMs)).padEnd(20)} (${[mid(a, (h) => h.totalCpuMs), mid(a, (h) => h.wallMs), mid(a, (h) => h.kernel?.[0] ?? -1)].map(Math.round).join(', ')}, ${mid(a, (h) => h.kernel?.[2] ?? -1)}x)`.padEnd(54) : ''
  let missed = 0
  const some = async (room) => { const a = []; for (let i = 0; i < TIMES && missed < 2; i++) { const { how: h } = await once(room, { ...how, cpuMs: 20000, wallMs: 40000, outputBytes: 1 << 22 }); a.push(h); if (h.end !== 'exit') { missed++; console.log(`  WRONG ${name}: ${JSON.stringify(h)}`); process.exitCode = 1 } } return a }
  for (const [way, more] of Object.entries(WAYS)) {
    const room = await make(lang, code, more), alone = await some(room)
    const second = await make(lang, code, server && way === 'one core' ? { pin: [1] } : way === 'one core' ? { pin: [2] } : more), [beside] = await Promise.all([some(room), some(second)])
    await room.close(); await second.close()
    console.log(`  ${name.padEnd(27)} ${way} alone ${row(alone)} a second room beside it ${row(beside)} ${mb(Math.min(...alone.map((h) => h.memory)))} … ${mb(Math.max(...alone.map((h) => h.memory)))} MB ${way === 'two cores' && !server ? outside(lang, code, how) : ''}`)
  }
}
if (server) {
  // Two visitors press the button at the same moment, and the website needs the same two cores. Which way is the quickest for everybody?
  // The website: a process that has one thousandth of a second of work every ten, as if somebody asked for something. How late is its answer?
  const site = spawn(process.execPath, ['-e', `let late = []; let due = performance.now() + 10
    const turn = () => { const t = performance.now() + 1; while (performance.now() < t); late.push(performance.now() - due - 1); due = Math.max(due + 10, performance.now()); setTimeout(turn, Math.max(0, due - performance.now())) }
    setTimeout(turn, 10); process.on('message', () => { process.send(late.sort((a, b) => a - b)); late = [] })`], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
  const cut = () => new Promise((yes) => { site.once('message', yes); site.send('cut') })
  const said = (a) => `the website is late by ${a[a.length >> 1]?.toFixed(1)} ms (middle), ${a[Math.floor(a.length * 0.95)]?.toFixed(1)} (one in twenty), ${a.at(-1)?.toFixed(0)} (most)`
  await new Promise((yes) => setTimeout(yes, 1500)); console.log(`\ntwo visitors at once on the two cores. Without them ${said(await cut())}`)
  const lines = (lang) => programs[`30,000 lines, ${lang}`]?.[1]
  const visits = [['C++, compiled, 10 tests', 'cpp', PROGRAMS.cpp, 'compute 20000000\n', 10], ['C++, compiled, 5 x 30,000 lines', 'cpp', lines('endl'), '', 5], ['Python, 10 tests', 'python', PROGRAMS.python, 'compute 200000\n', 10], ['Java, compiled, 10 tests', 'java', PROGRAMS.java, 'compute 20000000\n', 10], ['Java, compiled, 5 x 30,000 lines', 'java', lines('Java'), '', 5]]
  const ways = { 'both at once, two cores together': [[0, 1], [0, 1]], 'both at once, a core for each': [[0], [1]], 'one after the other, both cores': null }
  for (const [name, lang, code, input, n] of visits) {
    if (!code || !there.languages[lang]) continue
    for (const [way, pins] of Object.entries(ways)) {
      const t = performance.now(), shown = []
      const visit = async (pin) => { const room = await make(lang, code, { pin }); for (let i = 0; i < n; i++) { const { how } = await once(room, { input, cpuMs: 20000, wallMs: 40000, outputBytes: 1 << 22 }); shown.push(how.cpuMs); if (how.end !== 'exit') { console.log(`  WRONG ${JSON.stringify(how)}`); process.exitCode = 1 } } await room.close(); return performance.now() - t }
      await cut()
      const done = pins ? await Promise.all(pins.map(visit)) : [await visit([0, 1]), await visit([0, 1])]
      console.log(`  ${name.padEnd(33)} ${way.padEnd(33)} done after ${done.sort((a, b) => a - b).map((x) => x.toFixed(0)).join(' and ')} ms, a test shows ${stat(shown).padEnd(18)} ms, ${said(await cut())}`)
    }
  }
  site.kill(); process.exit()
}

console.log('\nJava: what an empty program holds (as the kernel of the server counts / as gVisor counts), and a program that throws much away')
if (there.languages.java) {
  const code = `import java.util.*; public class Main { public static void main(String[] a) { Scanner s = new Scanner(System.in); long n = s.nextLong(), sum = 0; for (long i = 0; i < n; i++) { Integer[] x = new Integer[20]; x[(int) (i % 20)] = (int) i; sum += x[(int) (i % 20)] + new ArrayList<Long>(4).size(); } System.out.println(sum); } }`
  const java = (change) => { const v = findVersion('java'); return { ...v, run: (m) => change(v.run(m)) } }
  for (const [name, change] of [['as it is', (x) => x], ['-Xshare:off', (x) => x.map((w) => w === '-Xshare:auto' ? '-Xshare:off' : w)], ['a heap as large as Java likes', (x) => x.filter((w) => !/^-Xms|NewRatio/.test(w))], ['-Xms8m', (x) => x.map((w) => /^-Xms/.test(w) ? '-Xms8m' : w)], ['-Xms64m', (x) => x.map((w) => /^-Xms/.test(w) ? '-Xms64m' : w)], ['only the first compiler', (x) => [x[0], '-XX:TieredStopAtLevel=1', ...x.slice(1)]]]) {
    const v = java(change), room = await _openRaw({ socket: there.socket, v, files: { 'Main.java': code }, flags: [] }); await room.compile()
    const a = [], b = []; for (let i = 0; i < 3; i++) { a.push((await once(room, { input: '0\n' })).how); b.push((await once(room, { input: '30000000\n', cpuMs: 20000, wallMs: 40000 })).how) } await room.close()
    console.log(`  ${name.padEnd(30)} empty ${a.map((h) => `${mb(h.whole)}/${mb(h.rss)}`).join(' ')} MB, ${stat(a.map((h) => h.cpuMs))} ms; throws away ${b.map((h) => mb(h.whole)).join(' ')} MB, ${stat(b.map((h) => h.cpuMs))} ms ${b[0].end}`)
  }
}

console.log('\nmemory: what the program takes, and what is measured (the kernel of the server / the program itself)')
const taker = await make('c', '#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main(void) { int n, times; scanf("%d %d", &n, &times); while (times--) { volatile char *p = malloc((size_t)n << 20); for (size_t i = 0; i < (size_t)n << 20; i += 512) p[i] = 1; if (times) free((void *)p); } puts("fine"); }')
for (const [n, times] of [[1, 1], [10, 1], [50, 1], [100, 1], [200, 1], [240, 1], [250, 1], [200, 20], [10, 1], [1, 1]]) {
  const { how } = await once(taker, { input: `${n} ${times}`, cpuMs: 20000, wallMs: 40000 })
  console.log(`  ${n} MB${times > 1 ? ` taken and given back ${times} times` : ''}: ${how.end}, ${mb(how.memory)} / ${mb(how.rss)} MB, whole ${mb(how.whole)}, ${how.cpuMs} ms, rested ${how.rested} ms`)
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
for (const flags of [[], ['--directfs=true'], ['--overlay2=all:memory'], ['--file-access=shared']]) {
  const row = []
  for (const lang of ['cpp', 'python', 'java', 'ts'].filter((l) => there.languages[l])) {
    const code = lang === 'cpp' ? '#include <bits/stdc++.h>\nint main() { for (int i = 0; i < 100000; i++) std::cout << i << std::endl; }' : PROGRAMS[lang]
    try { const room = await make(lang, code, { flags }), { how } = await once(room, { input: 'hello\n', outputBytes: 1 << 22 }); await room.close(); row.push(`${lang} ${room.opened.toFixed(0)}, ${room.made.ms.toFixed(0)}, ${how.cpuMs}`) } catch (e) { row.push(`${lang} ${e.message} ${e.detail || ''}`.slice(0, 200)) }
  }
  console.log(`  ${(flags[0] || 'as it is').padEnd(24)} ${row.join(' · ')}`)
}
