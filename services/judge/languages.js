// The languages of our own judge: what each version is called, which file starts, how it is compiled and run.
//
// Paths are those inside the room (services/judge/room): the compilers of C and C++ belong to its system, all others lie in /lang/<tool>,
// put there by scripts/judge-setup.sh. The program lies in /box, which it can read but not write; /tmp is its own.
//
// Flags follow what the judges publish:
//   AtCoder     https://img.atcoder.jp/file/language-update/2025-10/language-list.html   -O2, gnu++; node --stack-size; python int_max_str_digits=0
//   Codeforces  https://codeforces.com/blog/entry/121114                                  -O2 -DONLINE_JUDGE, a stack of 256 MB, java SerialGC -Xss64m and a small heap to begin with
//   DOMjudge    https://github.com/DOMjudge/domjudge/tree/main/sql/files/defaultdata      -O2 -static -pipe -lm; java SerialGC -Xmx -Xss
//   LeetCode    support article 360011833974                                              -O2, C++23, the newest Java with a long life
//
// memory: MB for the compiler · timeMs: processor time for the compiler · processes: how many processes and threads at once ·
// reserve: MB that a runtime may grow by while the program runs, beyond its limit and beyond what the empty program needs (that is measured by the setup) ·
// full: what the language says when its memory ran out, so that it is called that and not a crash.

/** MB of stack for the first thread: three quarters of the memory, so that a call without an end is told as a full stack and not as full memory. */
export const stackOf = (memory) => Math.max(8, Math.min(256, Math.floor(memory * 0.75)))

const ENV = ['PATH=/usr/bin:/bin', 'HOME=/tmp', 'TMPDIR=/tmp', 'LANG=C.UTF-8', 'LC_ALL=C.UTF-8', 'ONLINE_JUDGE=1']
const GNU = '/usr/bin/aarch64-linux-gnu-'

// A processor of this kind answers 0 to a division by zero. Every other judge ends the program there, so the compiler puts that in: a trap (SIGTRAP).
// -pipe and -static don't matter for the prepared header of the setup, everything else has to be the same there (header in judge-setup.sh).
const ZERO = (gcc) => ['-fsanitize=integer-divide-by-zero', gcc < 13 ? '-fsanitize-undefined-trap-on-error' : '-fsanitize-trap=integer-divide-by-zero']
const c = (gcc, std, flag) => ({
  id: `gcc${gcc}-${std}`, name: `GCC ${gcc}`, standard: `C${std}`, needs: [`gcc${gcc}`],
  compile: [`${GNU}gcc-${gcc}`, `-std=${flag || 'gnu' + std}`, '-O2', '-static', '-s', '-pipe', '-w', '-DONLINE_JUDGE', ...ZERO(gcc), 'main.c', '-o', 'main', '-lm'],
  run: () => ['/box/main'],
})
// Not static, though other judges have it so: to put the whole library of C++ into every program took the linker half a second, a third of the compiling.
// The program finds the library in the room instead.
const cpp = (gcc, std, flag) => ({
  id: `gcc${gcc}-${std}`, name: `GCC ${gcc}`, standard: `C++${std}`, needs: [`gcc${gcc}`],
  compile: [`${GNU}g++-${gcc}`, `-std=${flag || 'gnu++' + std}`, '-O2', '-s', '-pipe', '-w', '-DONLINE_JUDGE', ...ZERO(gcc), 'main.cpp', '-o', 'main', '-lm'],
  run: () => ['/box/main'],
})

// A call without an end: on the way back through a full stack the JVM takes up to six times the stack for itself. So the stack is 32 MB (enough for half a
// million simple calls) and the reserve 256, else it would be chance whether somebody reads "too deep" or "memory". The heap stays at the limit of the task.
const JVM = ['-XX:+UseSerialGC', '-XX:NewRatio=5', '-Xms32m', '-XX:-UsePerfData', '-Xshare:auto', '-Dfile.encoding=UTF-8']
const java = (v) => ({
  id: String(v), name: `Java ${v}`, needs: [`jdk${v}`],
  // The compiler is itself a Java program: its first tier is enough for it, and its classes come from an archive where the version has one.
  compile: [`/lang/jdk${v}/bin/javac`, '-J-XX:+UseSerialGC', '-J-XX:TieredStopAtLevel=1', '-J-XX:-UsePerfData', '-J-Xshare:auto', '-J-Xmx512m',
    ...(v >= 17 ? [`-J-XX:SharedArchiveFile=/lang/jdk${v}/javac.jsa`] : []), '-encoding', 'UTF-8', '-nowarn', '-proc:none', '-d', '/box', 'Main.java'],
  run: (memory) => [`/lang/jdk${v}/bin/java`, ...JVM, '-Xss32m', `-Xmx${memory}m`, '-cp', '/box', 'Main'],
})

const python = (v) => ({
  id: v, name: `Python ${v}`, needs: [`py${v.replace('.', '')}`],
  compile: [`/lang/py${v.replace('.', '')}/bin/python${v}`, '-I', '-B', '-c', CHECK],
  run: () => [`/lang/py${v.replace('.', '')}/bin/python${v}`, '-B', ...(v === '3.10' ? [] : ['-X', 'int_max_str_digits=0']), '/box/main.py'],
})
// Reads the grammar of every file without running anything of it.
const CHECK = 'import glob,sys\nfor f in sorted(glob.glob("/box/*.py")):\n  try: compile(open(f,encoding="utf8").read(),f[5:],"exec")\n  except (SyntaxError,ValueError) as e:\n    import traceback; traceback.print_exception(type(e),e,None); sys.exit(1)'

// Node keeps what it has only just made beside the heap: three times 64 MB in version 24, three times 16 in version 22. Without a limit for that a program
// with much rubbish and little in use goes over the room's memory. It costs about a tenth more time where a program makes the most of it.
const YOUNG = 16
const node = (v) => ({
  id: String(v), name: `Node.js ${v}`, needs: [`node${v}`],
  compile: [`/lang/node${v}/bin/node`, '--check', 'main.js'],
  run: (memory) => [`/lang/node${v}/bin/node`, `--max-old-space-size=${memory}`, `--max-semi-space-size=${YOUNG}`, `--stack-size=${Math.min(63000, Math.floor(stackOf(memory) * 1024 * 0.85))}`, '/box/main.js'],
})

const ts = (v, tsc) => ({
  id: v, name: `TypeScript ${v}`, needs: [`ts${v.replace('.', '')}`, 'node24'],
  compile: [...tsc, '--target', 'es2024', '--lib', 'es2024', '--module', 'commonjs', ...(v.startsWith('5') ? ['--moduleResolution', 'node10'] : []), '--typeRoots', '/lang/tstypes/node_modules/@types', '--types', 'node',
    '--strict', 'false', '--skipLibCheck', '--noEmitOnError', '--pretty', 'false', '--inlineSourceMap', '--outDir', '/box', '/box/main.ts'],
  run: (m) => { const [program, ...more] = node(24).run(m); return [program, '--enable-source-maps', ...more] },      // a mistake is told with its line in the visitor's own file
})

const rust = (edition) => ({
  id: edition, name: 'Rust 1.101', standard: `edition ${edition}`, needs: ['rust'],
  compile: ['/lang/rust/bin/rustc', `--edition=${edition}`, '-O', '-C', 'target-feature=+crt-static', '-C', 'strip=symbols', '-C', `linker=${GNU}gcc-15`, '--cap-lints=allow', '--cfg', 'ONLINE_JUDGE', 'main.rs', '-o', 'main'],
  run: () => ['/box/main'],
})

const go = (v) => ({
  id: v, name: `Go ${v}`, needs: [`go${v.replace('.', '')}`],
  // `go build` would look at every package of the library each time. The two programs behind it need only the list the setup has made.
  compile: ['/bin/sh', '-c', `T=/lang/go${v.replace('.', '')}/pkg/tool/linux_arm64; L=/lang/go${v.replace('.', '')}/importcfg; $T/compile -p main -complete -lang=go${v} -importcfg $L -o /tmp/main.a *.go && $T/link -s -w -importcfg $L -o main /tmp/main.a`],
  run: () => ['/box/main'], env: (memory) => [`GOMEMLIMIT=${Math.max(16, Math.round(memory * 0.9))}MiB`, 'GOTRACEBACK=single'],
})

const csharp = (v) => ({
  id: v, name: `C# ${v}`, standard: '.NET 10', needs: ['dotnet10'],
  compile: ['/lang/dotnet10/dotnet', '/lang/dotnet10/csc/csc.dll', '@/lang/dotnet10/judge.rsp', `-langversion:${v}`, '-debug:embedded', '-out:/box/Main.dll', 'Main.cs'],
  run: () => ['/lang/dotnet10/dotnet', 'exec', '--runtimeconfig', '/lang/dotnet10/Main.runtimeconfig.json', '/box/Main.dll'],
  env: (memory) => [...DOTNET, `DOTNET_GCHeapHardLimit=0x${(memory * 1048576).toString(16)}`],
})
const DOTNET = ['DOTNET_ROOT=/lang/dotnet10', 'DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1', 'DOTNET_EnableDiagnostics=0', 'DOTNET_gcServer=0', 'DOTNET_gcConcurrent=0', 'DOTNET_TieredPGO=0', 'DOTNET_CLI_TELEMETRY_OPTOUT=1', 'DOTNET_NOLOGO=1', 'DOTNET_DefaultStackSize=4000000']

const kotlin = {
  id: '2.5', name: 'Kotlin 2.5', needs: ['kotlin', 'jdk21'],
  compile: ['/lang/jdk21/bin/java', '-Xmx768m', '-XX:+UseSerialGC', '-XX:TieredStopAtLevel=1', '-XX:-UsePerfData', '-Xshare:auto', '-XX:SharedArchiveFile=/lang/kotlin/kotlinc.jsa',
    '-cp', '/lang/kotlin/lib/kotlin-compiler.jar:/lang/kotlin/lib/kotlin-stdlib.jar:/lang/kotlin/lib/kotlin-script-runtime.jar:/lang/kotlin/lib/kotlin-reflect.jar:/lang/kotlin/lib/kotlinx-coroutines-core-jvm.jar:/lang/kotlin/lib/trove4j.jar:/lang/kotlin/lib/annotations-13.0.jar',
    'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler', '-kotlin-home', '/lang/kotlin', '-no-reflect', '-nowarn', '-jvm-target', '21', '-d', '/box', 'Main.kt'],
  run: (memory) => ['/lang/jdk21/bin/java', ...JVM, '-Xss32m', `-Xmx${memory}m`, '-cp', '/box:/lang/kotlin/lib/kotlin-stdlib.jar', 'MainKt'],
}

const JAVA_FULL = /java\.lang\.OutOfMemoryError|insufficient memory for the Java Runtime/
export const LANGUAGES = [
  { id: 'c', name: 'C', file: 'main.c', memory: 512, timeMs: 10000, processes: 32, reserve: 0, standard: 'gcc15-17',
    versions: [c(15, 23), c(15, 17), c(15, 11), c(13, 23, 'gnu2x'), c(13, 17), c(13, 11), c(11, 17), c(11, 11)] },
  { id: 'cpp', name: 'C++', file: 'main.cpp', memory: 1024, timeMs: 15000, processes: 32, reserve: 0, standard: 'gcc15-23',
    versions: [cpp(15, 23), cpp(15, 20), cpp(15, 17), cpp(15, 14), cpp(15, 11), cpp(13, 23), cpp(13, 20), cpp(13, 17), cpp(13, 14), cpp(13, 11), cpp(11, 20), cpp(11, 17), cpp(11, 14), cpp(11, 11)],
    full: /std::bad_alloc/ },
  { id: 'java', name: 'Java', file: 'Main.java', memory: 768, timeMs: 15000, processes: 100, reserve: 256, standard: '21', versions: [java(25), java(21), java(17), java(11), java(8)], full: JAVA_FULL },
  { id: 'python', name: 'Python', file: 'main.py', memory: 256, timeMs: 5000, processes: 32, reserve: 16, standard: '3.14',
    versions: [python('3.15'), python('3.14'), python('3.13'), python('3.12'), python('3.11'), python('3.10'),
      { id: 'pypy3.12', name: 'PyPy 3.12', needs: ['pypy312'], reserve: 48, compile: ['/lang/pypy312/bin/pypy3', '-I', '-B', '-c', CHECK], run: () => ['/lang/pypy312/bin/pypy3', '-B', '-X', 'int_max_str_digits=0', '/box/main.py'] }],
    full: /^MemoryError/m },
  { id: 'js', name: 'JavaScript', file: 'main.js', memory: 256, timeMs: 5000, processes: 64, reserve: 64, standard: '24', versions: [node(26), node(24), node(22), node(20)], full: /JavaScript heap out of memory|Array buffer allocation failed/ },
  { id: 'ts', name: 'TypeScript', file: 'main.ts', memory: 768, timeMs: 15000, processes: 64, reserve: 64, standard: '7.1',
    versions: [ts('7.1', ['/lang/ts71/lib/tsc']), ts('5.9', ['/lang/node24/bin/node', '/lang/ts59/lib/tsc.js'])], full: /JavaScript heap out of memory|Array buffer allocation failed/ },
  { id: 'rust', name: 'Rust', file: 'main.rs', memory: 1024, timeMs: 20000, processes: 64, reserve: 0, standard: '2024', versions: [rust('2024'), rust('2021')], full: /^memory allocation of \d+ bytes failed/m },
  { id: 'go', name: 'Go', file: 'main.go', memory: 1024, timeMs: 15000, processes: 64, reserve: 16, standard: '1.27', versions: [go('1.27'), go('1.26')], full: /^(fatal error|runtime): out of memory/m },
  { id: 'csharp', name: 'C#', file: 'Main.cs', memory: 768, timeMs: 15000, processes: 64, reserve: 64, standard: '14', versions: [csharp('14'), csharp('13'), csharp('12')], full: /System\.OutOfMemoryException|^Out of memory/m },
  { id: 'kotlin', name: 'Kotlin', file: 'Main.kt', memory: 1100, timeMs: 30000, processes: 100, reserve: 256, standard: '2.5', versions: [kotlin], full: JAVA_FULL },
]

const byId = new Map(LANGUAGES.flatMap((l) => l.versions.map((v) => [`${l.id}/${v.id}`, { ...v, lang: l }])))

/** The description of one version, or null when there is none. Without a version: the usual one of the language. */
export function findVersion(lang, version) {
  const l = LANGUAGES.find((x) => x.id === lang)
  return l ? byId.get(`${lang}/${version || l.standard}`) || null : null
}

/** What is started in the room for it: program, arguments, environment, limits. `memory` in MB is that of the task and belongs to the program alone:
 *  the language's own switch is set to it, and the wall of the room stands behind it, after what the empty program of this version needs (v.base). */
export function commandsOf(v, memory = 256) {
  const l = v.lang
  const env = [...ENV, ...(l.id === 'csharp' ? DOTNET : [])], need = v.base ? Math.ceil(v.base.held / 1048576) : 300      // not measured yet: only while the setup does that
  return {
    // Nothing of a visitor runs yet when it compiles. With 64 threads the TypeScript compiler, a Go program, did not start now and then.
    compile: v.compile ? { argv: v.compile, env, memory: l.memory, cpuMs: l.timeMs, wallMs: l.timeMs * 3, processes: Math.max(128, l.processes), stack: 256 } : null,
    run: { argv: v.run(memory), env: [...ENV, ...(v.env ? v.env(memory) : [])], memory: memory + need + (v.reserve ?? l.reserve), base: v.base ? need : null, processes: l.processes, stack: stackOf(memory) },
  }
}

/** For the page: every language with its versions. `state` is what state() of room.js says. */
export function listLanguages(state) {
  return LANGUAGES.map((l) => {
    const there = new Set(state?.ok ? state.languages[l.id] || [] : [])
    const versions = l.versions.map((v) => ({
      id: v.id, name: v.name, ...(v.standard ? { standard: v.standard } : {}), default: v.id === l.standard, ready: there.has(v.id),
      startMs: state?.startMs?.[`${l.id}/${v.id}`] ?? null,
    }))
    return { id: l.id, name: l.name, file: l.file, versions, ready: versions.some((v) => v.ready) }
  })
}

/** Which tools of the setup a version needs. */
export const toolsOf = (v) => v.needs
