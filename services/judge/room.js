// The locked room in which a visitor's program is compiled and run. One room for one press of "Run" or "Submit".
//
//   const room = await open({ lang: 'cpp', version: 'gcc15-23', files: { 'main.cpp': text } })
//   const made = await room.compile()                                  { ok, text, ms, … }
//   const proc = room.start({ memory: 256, outputBytes: 1e6, cpuMs: 1000, wallMs: 3000, onOut })
//   await proc.write(input); … await proc.lap({ cpuMs, wallMs }); … proc.end(); const how = await proc.done
//   await room.close()
//
// This file only speaks with the warden (room/warden.py): systemd starts one for every connection and ends it, with everything in the room,
// when the connection ends. That is also what happens when this process dies. How the room is locked stands at the top of warden.py,
// why it is built like that in room/README.md. If a wall is missing nothing runs: open() fails with the code NO_ROOM, never "without it for now".
import { createHash } from 'node:crypto'
import { connect } from 'node:net'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { availableParallelism, homedir } from 'node:os'
import { join } from 'node:path'
import { LANGUAGES, findVersion, commandsOf } from './languages.js'

const VERSION = 1
const PIECE = 64 * 1024
const OLD = 90 * 86400e3      // a wall that nobody has renewed for so long is none any more (judge-setup.sh renew: the button or the switch of the owner)
const WALLS = ['kernel', 'network', 'readonly', 'apart', 'locked', 'held', 'limits', 'service']
const PLACES = () => process.env.JUDGE_HOME ? [process.env.JUDGE_HOME] : ['/opt/sid-judge', join(homedir(), '.sid-judge')]

// What only the log and the setup may see: the inner reason, gVisor's own words, where the door is. It can be read by its name, but it doesn't come
// along when somebody copies the object or turns it into JSON for a page. A visitor gets `message`, `text`, `stderr` and plain words, nothing else.
const hide = (to, secret) => { for (const [k, value] of Object.entries(secret)) if (value !== undefined) Object.defineProperty(to, k, { value, enumerable: false }); return to }

export class RoomError extends Error {
  constructor(message, code = 'NO_ROOM', secret = {}) { super(message); this.code = code; hide(this, secret) }
}

// ── what is installed ───────────────────────────────────────────────────────

let kept = { path: null, at: 0, looked: 0, value: null }
const no = (why) => ({ ok: false, why, languages: {}, startMs: {} })

/** What can run here. Cheap: one small file the setup wrote, read again only when it has changed. */
export function state() {
  if (process.platform !== 'linux') return no('Programs run only on the server, which is a Linux.')
  if (kept.value && Date.now() - kept.looked < 2000) return kept.value
  kept.looked = Date.now()
  for (const home of PLACES()) {
    const path = join(home, 'installed.json')
    try {
      if (existsSync(join(home, 'measure'))) { kept.value = null; return no('The room is being measured. No program runs meanwhile.') }
      const at = statSync(path).mtimeMs
      let looked = at; try { looked = statSync(join(home, 'looked')).mtimeMs } catch { /* set up just now */ }
      if (kept.value && kept.path === path && kept.at === at && kept.value.looked === looked && Date.now() - looked < OLD) return kept.value
      const told = JSON.parse(readFileSync(path, 'utf8'))
      const languages = {}
      for (const l of LANGUAGES) {
        const there = l.versions.filter((v) => told.works?.includes(`${l.id}/${v.id}`) && told.base?.[`${l.id}/${v.id}`]).map((v) => v.id)
        if (there.length) languages[l.id] = there
      }
      const value = told.version !== VERSION ? no('The room is of another version than the server. The setup has to run once more.')
        : !told.ready ? no(told.why || 'The setup of the room is not finished.')
          : Date.now() - looked > OLD ? no('The walls of the room have not been renewed for 90 days, so nothing runs in it. "judge-setup.sh renew" does that.')
          : hide({ ok: true, why: null, languages, startMs: told.startMs || {}, speed: told.speed || null, mode: told.mode, gvisor: told.gvisor, at: told.at, looked }, { socket: told.socket, base: told.base })
      kept = { path, at, looked: Date.now(), value }
      return value
    } catch (e) { if (e.code !== 'ENOENT') return no('What the setup wrote down cannot be read.') }
  }
  kept.value = null
  return no('The room for programs is not set up yet.')
}

// ── the connection to one warden ────────────────────────────────────────────

const frame = (kind, content = Buffer.alloc(0)) => {
  const body = Buffer.isBuffer(content) ? content : Buffer.from(JSON.stringify(content))
  const head = Buffer.allocUnsafe(5); head.write(kind, 0, 'latin1'); head.writeUInt32BE(body.length, 1)
  return [head, body]
}

class Wire {
  constructor(path) {
    this.parts = []; this.size = 0; this.on = {}; this.gone = null
    this.socket = connect(path)
    this.ended = new Promise((yes) => this.socket.once('close', () => { clearTimeout(this.late); yes() }))
    this.socket.on('data', (piece) => { if (this.gone) return; this.parts.push(piece); this.size += piece.length; this.read() })
    this.over = (e) => { if (this.gone) return; this.gone = e || new Error('The connection to the room ended.'); this.socket.destroy(); this.on.gone?.(this.gone) }
    this.socket.on('error', this.over); this.socket.on('close', () => this.over())
  }

  send(kind, content) { if (!this.gone) { this.socket.cork(); for (const b of frame(kind, content)) this.socket.write(b); this.socket.uncork() } }

  take(n) {
    if (this.parts[0].length < n) this.parts = [Buffer.concat(this.parts)]
    const first = this.parts[0], got = first.subarray(0, n)
    if (first.length === n) this.parts.shift(); else this.parts[0] = first.subarray(n)
    this.size -= n
    return got
  }

  read() {
    for (;;) {
      if (this.want === undefined) { if (this.size < 5) return; const head = this.take(5); this.kind = String.fromCharCode(head[0]); this.want = head.readUInt32BE(1) }
      if (this.size < this.want) return
      if (this.gone) return
      const body = this.want ? this.take(this.want) : Buffer.alloc(0); this.want = undefined
      let content = body
      try { if (this.kind === 'a' && body.length !== 4) throw new Error('short'); if (!'waB'.includes(this.kind)) content = JSON.parse(body.toString('utf8')) } catch { this.over(new Error('The room says something that cannot be read.')); return }
      this.on[this.kind]?.(content)
    }
  }

  // Says goodbye. The warden hangs up when everything in its room is gone, and `ended` comes only then. One that doesn't is left behind after 5 seconds.
  end() {
    this.gone ||= new Error('closed'); this.parts = []; this.size = 0
    if (!this.late && !this.socket.destroyed) { this.late = setTimeout(() => this.socket.destroy(), 5000); this.socket.end() }
  }
}

// ── a room ──────────────────────────────────────────────────────────────────

// A room gets two processor cores: one for the program and one for gVisor, which answers it. On a single one every line a program prints costs 30 µs,
// with two it is 5. Two rooms never share a core as long as there are enough; on a server with two cores they share both.
const taken = new Set()
function pair() {
  const n = availableParallelism()
  if (n < 4) return null
  for (let i = n - 2; i >= 0; i -= 2) if (!taken.has(i)) { taken.add(i); return [i, i + 1] }
  return null
}

// systemd lets only so many wardens in at once (MaxConnections in judge-setup.sh, twice as many as here) and turns the next one away, which would look as if
// the room were broken. A room that was closed still counts until its warden is gone: some 70 ms, more when it was still opening. So who opens rooms and
// closes them faster than that waits for a place here.
const MOST = 4, queue = []
let places = MOST
async function place(signal) {
  if (places > 0) { places--; return }
  await new Promise((yes, fail) => {
    const mine = () => { clearTimeout(late); signal?.removeEventListener('abort', off); yes() }
    const away = (e) => { clearTimeout(late); signal?.removeEventListener('abort', off); queue.splice(queue.indexOf(mine), 1); fail(e) }, off = () => away(signal.reason)
    const late = setTimeout(() => away(new RoomError('Too many rooms are open at the same time.', 'TOO_MANY')), 30000)
    signal?.addEventListener('abort', off, { once: true }); queue.push(mine)
  })
}
const giveBack = () => { const next = queue.shift(); if (next) next(); else places++ }

const number = (x, least, most, name) => { const n = Number(x); if (!Number.isFinite(n) || n < least || n > most) throw new RoomError(`${name} has to be between ${least} and ${most}.`, 'BAD_LIMIT'); return n }

/** A new, empty, locked room. Fails with NO_ROOM when a wall is missing, with NO_LANGUAGE when the version isn't installed. */
export async function open({ lang, version, files, built, signal }) {
  const now = state()
  if (!now.ok) throw new RoomError(now.why)
  const found = findVersion(lang, version), known = found && now.base[`${lang}/${found.id}`], v = found && { ...found, base: built && known?.again || known }
  if (!v || !now.languages[lang]?.includes(v.id)) throw new RoomError('This version of the language is not installed.', 'NO_LANGUAGE')
  const names = Object.keys(files || {})
  if (!names.includes(v.lang.file)) throw new RoomError(`The file ${v.lang.file} is missing.`, 'BAD_FILES')
  if (names.length > 16 || names.some((n) => !/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/.test(n)) || names.reduce((n, k) => n + Buffer.byteLength(files[k]), 0) > 2 << 20) throw new RoomError('At most 16 files with plain names, 2 MB together.', 'BAD_FILES')
  const same = sameness(now, v, files)
  if (built && !(Buffer.isBuffer(built) && built.length > 32 && built.length <= (16 << 20) + 32 && seal(same, built.subarray(32)).equals(built.subarray(0, 32)))) throw new RoomError('What was built before is not of this program.', 'BAD_BUILT')
  return openRaw({ socket: now.socket, v, files, same, built: built?.subarray(32), signal })
}

// What a compiler made is only good for exactly the same text, version and setup of the room. All of that is sealed in with it, so that bytes that were
// mixed up or changed on the way never start: open() fails with BAD_BUILT, and whoever asked compiles again.
const sameness = (now, v, files) => createHash('sha256').update(JSON.stringify([VERSION, now.at, now.gvisor, v.lang.id, v.id, Object.keys(files).sort().map((k) => [k, String(files[k])])])).digest()
const seal = (same, body) => createHash('sha256').update(same).update(body).digest()

/** Under which name to keep what room.built() gives: the same only for the same text of every file, the same version, and the same setup of the room.
 *  null when nothing can run. Put the visitor in as well (who), else somebody can see by the time whether another one had sent the same program. */
export function builtKey({ lang, version, files, who = '' }) {
  const now = state(), v = now.ok && findVersion(lang, version); if (!v) return null
  return createHash('sha256').update(sameness(now, v, files)).update(String(who)).digest('hex')
}

async function openRaw({ socket, v, files, same, built, signal, flags, talk, pin = true }) {
  signal?.throwIfAborted()
  await place(signal)
  if (signal?.aborted) { giveBack(); throw signal.reason }
  let cores = pin === true ? pair() : pin || null      // a list of cores or none at all: only to be measured
  const wire = new Wire(socket); wire.ended.then(giveBack)      // the place is free again when the warden has hung up
  const give = () => { if (pin === true && cores) taken.delete(cores[0]); cores = null }
  const stop = () => { give(); wire.end() }
  try {
    const ready = await new Promise((yes, fail) => {
      const late = setTimeout(() => fail(new RoomError('The room did not open in time.', 'NO_ROOM', { detail: 'no answer within 20 seconds' })), 20000)
      const over = (fn) => (x) => { clearTimeout(late); signal?.removeEventListener('abort', gone); fn(x) }
      const gone = () => over(fail)(signal.reason)
      signal?.addEventListener('abort', gone, { once: true })
      wire.on = { r: over(yes), '!': over((x) => fail(new RoomError('The room could not be locked, so nothing runs.', 'NO_ROOM', { detail: x.why, log: x.log }))), gone: over((e) => fail(new RoomError('The room cannot be reached.', 'NO_ROOM', { detail: e.message }))) }
      wire.send('o', { v: VERSION, files, cores, ...(flags ? { flags } : {}), ...(talk ? { talk } : {}) })
    })
    const missing = WALLS.filter((w) => ready.walls?.[w] !== true)
    if (ready.v !== VERSION || missing.length) throw new RoomError('The room could not be locked, so nothing runs.', 'NO_ROOM', { detail: 'missing: ' + missing.join(', ') })
    return Object.assign(new Room(wire, v, signal, stop, ready), { made: built || null, same })
  } catch (e) { stop(); throw e }
}

const broken = (detail, more = {}) => hide({ end: 'broken', code: null, signal: null, cpuMs: 0, wallMs: 0, totalCpuMs: 0, memory: 0, stderr: '', ...more }, { detail })

class Room {
  constructor(wire, v, signal, stop, ready) {
    Object.assign(this, { wire, gone: wire.ended, v, signal, stop, ready, proc: null, closed: false, compiled: !v.compile })
    this.abort = () => { this.proc?.kill(); setTimeout(() => this.close(), 1500).unref() }
    signal?.addEventListener('abort', this.abort, { once: true })
    wire.on = { gone: (e) => this.over(e.message), '!': (x) => this.over(x.why) }
  }

  // The room itself failed: whoever waits gets 'broken', and nothing more runs in it.
  over(why) { this.broken = why; const w = this.waits; this.waits = null; w?.(why); this.stop() }

  /** Compiles, or looks at the grammar where there is nothing to compile. */
  async compile({ timeMs, memory } = {}) {
    const job = commandsOf(this.v).compile
    if (!job) return { ok: true, ms: 0, cpuMs: 0, memory: 0, text: '', end: 'exit' }
    if (this.closed || this.broken || this.proc) return broken(this.broken || 'The room is closed or busy.', { ok: false, ms: 0, text: '' })
    if (timeMs) { job.cpuMs = number(timeMs, 100, 60000, 'The time'); job.wallMs = job.cpuMs * 3 }
    if (memory) job.memory = number(memory, 64, 1400, 'The memory')
    const how = await new Promise((yes) => {
      this.waits = (why) => yes(broken(why))
      this.wire.on.C = (x) => { this.waits = null; yes(x) }
      this.proc = { kill: () => this.wire.send('k') }
      if (this.signal?.aborted) this.proc.kill()
      if (this.made) this.wire.send('g', this.made); else this.wire.send('c', job)
    })
    this.proc = null
    const said = [how.text, how.stderr].map((x) => Buffer.from(x || '', 'base64').toString('utf8')).filter(Boolean).join('\n')
    this.compiled = how.end === 'exit' && how.code === 0
    return hide({ ok: this.compiled, ms: how.wallMs, cpuMs: how.cpuMs, memory: how.memory, text: clean(said), end: this.signal?.aborted && how.end !== 'broken' ? 'stopped' : how.end, code: how.code ?? null, signal: how.signal ?? null }, { detail: how.detail ?? how.why })
  }

  /** What the compiler made, as bytes for open({ built }) with the same files and version: compile() is then done at once. The warden took it out of the
   *  room before any program ran, so no program can have changed it. null when there is nothing, when it is larger than 16 MB, or while something runs.
   *  The room is busy until the answer is there: wait for it before start(). */
  built() {
    if (!this.compiled || !this.v.compile || !this.same || this.closed || this.broken || this.proc) return Promise.resolve(null)
    return new Promise((yes) => {
      const done = (bytes) => { this.proc = this.waits = null; yes(bytes?.length ? Buffer.concat([seal(this.same, bytes), bytes]) : null) }
      this.proc = { kill() {} }; this.waits = () => done(null); this.wire.on.B = done; this.wire.send('b')
    })
  }

  /** Starts the program. Limits are those of the task; what the language needs for itself is added here, and taken off again from what is told. */
  start({ memory, outputBytes = 1 << 20, cpuMs, wallMs, onOut }) {
    if (this.proc) throw new RoomError('One program at a time in a room.', 'BUSY')
    const own = number(memory, 16, 1024, 'The memory')
    const job = { ...commandsOf(this.v, own).run, outputBytes: number(outputBytes, 1, 1 << 26, 'The output'), cpuMs: number(cpuMs, 1, 60000, 'The time'), wallMs: number(wallMs, 1, 180000, 'The time') }
    return (this.proc = new Proc(this, job, own << 20, onOut))
  }

  /** Ends everything in the room and comes back at once. `await room.gone`: now nothing of it is left. */
  async close() {
    if (this.closed) return
    this.closed = true
    this.signal?.removeEventListener('abort', this.abort)
    this.over('closed')
  }
}

class Proc {
  constructor(room, job, limit, onOut) {
    // What belongs to the program: all that is held, less what the empty program of this version holds. A program that is
    // faster than the look of the warden is asked by gVisor's own count, where that is exact: a large runtime gets its memory in pieces of 2 MB and
    // touches little of them.
    const base = room.v.base || { held: 0, rss: 0 }, exact = (room.v.reserve ?? room.v.lang.reserve) <= 16
    const own = (held, rss = 0) => Math.min(limit, Math.max(0, held - base.held, exact ? rss - base.rss : 0))
    // A program that gets its tests one by one has started long ago when the first lap begins. Then what it goes on holding is taken off, not the
    // highest moment of a start: that one is some megabytes more, and every test would be told too small by them.
    const after = (held) => Math.min(limit, Math.max(0, held - (base.level ?? base.held)))
    let laps = 0, late = 0
    this.room = room; this.wire = room.wire; this.taken = 0; this.sent = 0; this.queue = []; this.asked = { L: [], U: [] }; this.finished = false
    const { on } = this.wire
    this.done = new Promise((yes) => {
      const finish = (x) => {
        if (this.finished) return
        this.finished = true; room.proc = null; room.waits = null
        for (const w of this.queue.splice(0)) w.yes()
        for (const list of Object.values(this.asked)) for (const w of list.splice(0)) w({ cpuMs: x.cpuMs, wallMs: x.wallMs, memory: x.memory })
        yes(x)
      }
      room.waits = (why) => finish(broken(why))
      on.d = (x) => {
        const stderr = Buffer.from(x.stderr, 'base64').toString('utf8')
        // A language that hits its own wall says so and ends by itself. That is no crash, its memory was full.
        const full = (x.end === 'exit' && x.code !== 0 || x.end === 'signal') && room.v.lang.full?.test(stderr)
        const end = full ? 'memory' : x.end
        finish(hide({ end, code: x.code, signal: x.signal, cpuMs: x.cpuMs, wallMs: x.wallMs, totalCpuMs: x.totalCpuMs, memory: end === 'memory' ? limit : Math.max(own(x.memory, x.rss), late, laps ? after(x.lap ?? 0) : 0), whole: x.memory, rss: x.rss, rested: x.rested, kernel: x.kernel, heap: x.heap, start: x.start, stderr: clean(stderr), stderrCut: x.stderrCut }, { detail: x.why }))
      }
      on.w = (piece) => { try { onOut?.(piece) } catch { /* the fault of the listener is not the program's */ } }
      on.a = (n) => { this.taken += n.readUInt32BE(0); while (this.queue.length && this.queue[0].until <= this.taken) this.queue.shift().yes() }
      for (const k of ['L', 'U']) on[k] = (x) => {
        const memory = laps ? after(x.memory) : own(x.memory)
        if (laps) late = Math.max(late, memory)
        if (k === 'L') laps++
        this.asked[k].shift()?.({ cpuMs: x.cpuMs, wallMs: x.wallMs, memory })
      }
      if (room.closed || room.broken || !room.compiled) { finish(broken(room.broken || (room.closed ? 'The room is closed.' : 'Nothing is compiled.'))); return }
      this.wire.send('s', job)
      if (room.signal?.aborted) this.kill()
    })
  }

  /** Input. Done when the program (or its pipe) has taken it. */
  write(data) {
    if (this.finished || this.ended) return Promise.resolve()
    const b = Buffer.isBuffer(data) ? data : Buffer.from(data)
    if (!b.length) return Promise.resolve()
    for (let i = 0; i < b.length; i += PIECE) this.wire.send('i', b.subarray(i, i + PIECE))
    this.sent += b.length
    return new Promise((yes) => this.queue.push({ until: this.sent, yes }))
  }

  /** No more input. */
  end() { if (!this.finished && !this.ended) { this.ended = true; this.wire.send('e') } }

  #ask(kind, content) { return this.finished ? this.done.then(({ cpuMs, wallMs, memory }) => ({ cpuMs, wallMs, memory })) : new Promise((yes) => { this.asked[kind.toUpperCase()].push(yes); this.wire.send(kind, content) }) }

  /** A new test begins: limits count from now. Says what the one that ends here needed. */
  lap({ cpuMs, wallMs }) { return this.#ask('l', { cpuMs: number(cpuMs, 1, 60000, 'The time'), wallMs: number(wallMs, 1, 180000, 'The time') }) }

  /** What this lap has needed so far. */
  usage() { return this.#ask('u') }

  kill() { if (!this.finished) this.wire.send('k') }
}

// Folders of the room and what ends a screen line say nothing to a visitor.
const clean = (t) => t.replaceAll('/box/', '').replace(/\u001b\[[0-9;]*[A-Za-z]/g, '').replace(/[^\P{Cc}\n\t]/gu, '')

// ── the real look ───────────────────────────────────────────────────────────

/** Opens a room, looks at every wall and runs an empty program. For the start of the judge and after something broke. */
export async function check() {
  const now = state()
  if (!now.ok) return { ok: false, missing: [{ wall: 'setup', why: now.why }] }
  const [lang, versions] = Object.entries(now.languages)[0] || []
  if (!lang) return { ok: false, missing: [{ wall: 'languages', why: 'No language is installed.' }] }
  try {
    const room = await openRaw({ socket: now.socket, v: findVersion(lang, versions[0]), files: {} })
    await room.close()
    return { ok: true, missing: [], walls: room.ready.walls, mode: now.mode }
  } catch (e) { return { ok: false, missing: [hide({ wall: 'room', why: e.message }, { detail: e.detail })] } }
}

/** Nothing to sweep: a room hangs on the connection to the process that opened it. Here so that nobody has to know that. */
export async function sweep() {}

/** For the setup and its tests only: a room without looking whether the setup has finished. */
export const _openRaw = openRaw
