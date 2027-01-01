// How exactly the room measures: the same program many times, alone and with others beside it; memory; many tests in one process.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { _openRaw, state } from '../../../services/judge/room.js'
import { findVersion } from '../../../services/judge/languages.js'
import { once } from './help.mjs'
import { PROGRAMS } from './programs.mjs'

const home = process.env.JUDGE_HOME || (existsSync('/opt/sid-judge/mode') ? '/opt/sid-judge' : join(homedir(), '.sid-judge')), note = join(home, 'measure')
if (existsSync(note)) { console.log('A measurement before this one was cut off and left its note behind. It is taken away.'); rmSync(note) }
const there = state(); if (!there.ok) { console.log(`Nothing can be measured: ${there.why}`); process.exit(1) }
const mb = (n) => (n / 1048576).toFixed(1)
const stat = (a) => { const s = [...a].sort((x, y) => x - y); return `${s[0].toFixed(0)} … ${s[s.length >> 1].toFixed(0)} … ${s.at(-1).toFixed(0)}` }
const make = async (lang, code, more = {}) => {
  const found = findVersion(lang), v = { ...found, base: there.base[`${lang}/${found.id}`] }, t = performance.now(), room = await _openRaw({ socket: there.socket, v, files: { [v.lang.file]: code }, flags: [], ...more })
  const opened = performance.now() - t, made = await room.compile(); if (!made.ok) throw new Error(made.text || made.detail)
  return Object.assign(room, { opened, made })
}
// Everything here runs while the room is set to measuring: then the warden takes other ways to start gVisor and says what gVisor itself needed.
// Cut off by the clock of the job, it says so and takes its note along: while that lies there, no program of a visitor runs.
const begun = performance.now(); let doing = 'the beginning'
writeFileSync(note, ''); process.on('exit', () => rmSync(note, { force: true }))
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { console.log(`CUT OFF after ${Math.round((performance.now() - begun) / 1000)} s, in: ${doing}`); process.exit(124) })
const say = (what) => { doing = what; console.log(`\n${what}`) }
const server = process.argv[2] === 'server'
const first = (file) => { try { return readFileSync(file, 'utf8').trim() } catch { return '?' } }
console.log(`${availableParallelism()} cores, ${there.mode}, kernel ${first('/proc/version').split(' ')[2]}, processor part ${/CPU part\s*:\s*(\S+)/.exec(first('/proc/cpuinfo'))?.[1]}, large pages ${first('/sys/kernel/mm/transparent_hugepage/enabled')}, meltdown: ${first('/sys/devices/system/cpu/vulnerabilities/meltdown')}, spectre: ${first('/sys/devices/system/cpu/vulnerabilities/spectre_v2')}`)

if (!server) {
  // The same empty program in ten new rooms: does everybody see the same number? What counts is the program's part, gVisor's own heap stands beside it.
  say('an empty program in ten new rooms: MB held by the program, and by gVisor itself')
  for (const lang of ['c', 'python', 'js', 'java', 'csharp', 'go'].filter((l) => there.languages[l])) {
    const all = []; for (let i = 0; i < 10; i++) { const room = await make(lang, PROGRAMS[lang]); all.push((await once(room, { input: 'hello\n' })).how); await room.close() }
    const spread = (f) => { const a = all.map(f).sort((x, y) => x - y); return `${mb(a[0])} … ${mb(a[5])} … ${mb(a.at(-1))}` }, far = Math.max(...all.map((h) => h.whole)) - Math.min(...all.map((h) => h.whole))
    console.log(`  ${lang.padEnd(8)} ${spread((h) => h.whole).padEnd(22)} gVisor ${spread((h) => h.heap).padEnd(22)} shown ${spread((h) => h.memory).padEnd(19)} without gVisor's pieces ${spread((h) => h.bare).padEnd(19)} counted from ${spread((h) => h.start[0]).padEnd(19)} processes then ${all.map((h) => h.start[1]).join(' ')}`); if (far > 4 << 20) { console.log('  WRONG that jumps'); process.exitCode = 1 }
  }
}

if (!server) {
  // What an empty program holds is taken off. Is that its highest moment, at the start, or what it goes on holding? After the line the input comes.
  say('how the memory goes up and down: ms:MB/processes the server sees, an empty program and one that takes 50 MB, both wait 100 ms for their input')
  for (const lang of ['c', 'python', 'js', 'csharp'].filter((l) => there.languages[l])) {
    const room = await make(lang, PROGRAMS[lang])
    for (const input of ['hello\n', 'hold 50\n', 'hello\n', 'hold 50\n']) {
      const proc = room.start({ memory: 256, cpuMs: 5000, wallMs: 15000 }); await new Promise((yes) => setTimeout(yes, 100)); const before = await proc.lap({ cpuMs: 5000, wallMs: 15000 }); await new Promise((yes) => setTimeout(yes, 50)); const idle = await proc.usage(); proc.write(input); proc.end(); const how = await proc.done
      console.log(`  ${lang.padEnd(7)} ${input.trim().padEnd(8)} shown before ${mb(before.memory)}, waiting ${mb(idle.memory)}, in all ${mb(how.memory)}, whole ${mb(how.whole)}, rested ${how.rested}: ${(how.way || []).map(([t, m, n]) => `${Math.round(t)}:${mb(m)}/${n}`).join(' ')}`)
    }
    await room.close()
  }
}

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
for (const [name, [lang, code, how]] of Object.entries(programs).filter(([n]) => !server || /computing|system calls|endl|^Python/.test(n))) {
  doing = name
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

say('where the time of the C++ compiler goes (middle of three, ms on the clock)')
for (const [name, change] of [['as it is', (x) => x], ['with -H: which headers it reads', (x) => [...x, '-H', '-Winvalid-pch']], ['does not link', (x) => [...x, '-c']], ['only reads it', (x) => [...x, '-fsyntax-only']], ['without the optimizer, nor the prepared header', (x) => x.map((w) => w === '-O2' ? '-O0' : w)], ['less optimizer, so without the prepared header', (x) => x.map((w) => w === '-O2' ? '-O1' : w)], ['not static, so less to link', (x) => x.filter((w) => w !== '-static')]]) {
  const found = findVersion('cpp'), v = { ...found, compile: change(found.compile), base: there.base[`cpp/${found.id}`] }, all = []
  for (let i = 0; i < 3; i++) { const room = await _openRaw({ socket: there.socket, v, files: { 'main.cpp': PROGRAMS.cpp }, flags: [] }); all.push(await room.compile()); await room.close() }
  const a = all.map((m) => m.ms).sort((x, y) => x - y), said = all[0].text.split('\n').filter((l) => /^[!x] |gch/.test(l)).slice(0, 3).join(' | ')
  console.log(`  ${name.padEnd(48)} ${a[1].toFixed(0)} ms, ${mb(all[0].memory)} MB ${all[0].end} ${all[0].code ?? ''} ${said}`)
}

say('memory: what the program takes, and what is measured (the kernel of the server / the program itself)')
const taker = await make('c', '#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main(void) { int n, times; scanf("%d %d", &n, &times); while (times--) { volatile char *p = malloc((size_t)n << 20); for (size_t i = 0; i < (size_t)n << 20; i += 512) p[i] = 1; if (times) free((void *)p); } puts("fine"); }')
for (const [n, times] of [[1, 1], [10, 1], [50, 1], [100, 1], [200, 1], [240, 1], [250, 1], [200, 20], [10, 1], [1, 1]]) {
  const { how } = await once(taker, { input: `${n} ${times}`, cpuMs: 20000, wallMs: 40000 })
  console.log(`  ${n} MB${times > 1 ? ` taken and given back ${times} times` : ''}: ${how.end}, ${mb(how.memory)} / ${mb(how.rss)} MB, whole ${mb(how.whole)}, ${how.cpuMs} ms, rested ${how.rested} ms`)
}
await taker.close()

say('many tests in one process: 300 tests, then one that is too slow')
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

say('deep recursion')
for (const [lang, code] of [['cpp', '#include <iostream>\nint f(int n) { volatile char a[100]; a[n % 100] = 1; return n ? f(n - 1) + a[n % 100] : 0; }\nint main() { std::cout << f(1000000) << std::endl; }'], ['python', 'import sys\nsys.setrecursionlimit(10**7)\ndef f(n): return n and f(n - 1) + 1\nprint(f(200000))'],
  ['js', 'const f = (n) => n ? f(n - 1) + 1 : 0; console.log(f(200000))'], ['java', 'public class Main { static int f(int n) { return n == 0 ? 0 : f(n - 1) + 1; } public static void main(String[] a) { System.out.println(f(300000)); } }']]) {
  if (!there.languages[lang]) continue
  const room = await make(lang, code), { how, out } = await once(room); await room.close()
  console.log(`  ${lang}: ${how.end} ${how.signal || how.code}, ${out.trim()}, ${mb(how.memory)} MB, ${how.cpuMs} ms ${how.stderr.slice(-200)}`)
}
