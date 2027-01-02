// What a visitor may get to see of a room: plain words, never a path of the server, the call of gVisor or its log.
// Runs everywhere: here a warden of straw speaks the worst, so that the room itself isn't needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:net'
import { readFileSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { _openRaw, check, open, state } from '../../../services/judge/room.js'
import { LANGUAGES, commandsOf, findVersion, listLanguages } from '../../../services/judge/languages.js'
import { once, skip, wait } from './help.mjs'

const INNER = '/opt/sid-judge/gvisor/runsc --root /state --network=none /home/someone/.sid-judge /sys/fs/cgroup/x /run/sid-judge.sock'
const SERVER = /\/(opt|home|root|run|sys|etc|var|state|bundle|gvisor|room)\b|runsc|bwrap|sid-judge|--[a-z]+=|[A-Z]:\\/
const WALLS = Object.fromEntries(['kernel', 'network', 'readonly', 'apart', 'locked', 'held', 'limits', 'service'].map((k) => [k, true]))

const number = (text, what) => { const m = what.exec(text); assert.ok(m, String(what)); return Number(m[1]) }

/** Every way in which an object could reach a page: as JSON, copied, as text, with its own fields. */
function clean(x, name) {
  const all = [JSON.stringify(x), JSON.stringify({ ...x }), String(x), String(x?.message ?? ''), ...Object.values(x ?? {}).map((v) => JSON.stringify(v) ?? '')]
  for (const text of all) assert.doesNotMatch(text, SERVER, name)
}

/** A warden that answers each letter with what it is told to. */
async function straw(t, answers) {
  const path = process.platform === 'win32' ? `\\\\.\\pipe\\judge-${process.pid}-${Math.random()}` : join(tmpdir(), `judge-${process.pid}-${Math.random()}.sock`)
  const server = createServer((socket) => {
    let kept = Buffer.alloc(0)
    socket.on('error', () => {}); socket.on('data', (piece) => {
      kept = Buffer.concat([kept, piece])
      while (kept.length >= 5 && kept.length >= 5 + kept.readUInt32BE(1)) {
        const kind = String.fromCharCode(kept[0]); kept = kept.subarray(5 + kept.readUInt32BE(1))
        const got = answers[kind]; if (got === 'gone') { socket.destroy(); return }
        if (got) { const body = Buffer.isBuffer(got[1]) ? got[1] : Buffer.from(JSON.stringify(got[1])), head = Buffer.alloc(5); head.write(got[0]); head.writeUInt32BE(body.length, 1); socket.write(Buffer.concat([head, body])) }
      }
    })
  })
  await new Promise((yes) => server.listen(path, yes))
  t.after(() => { server.close(); if (process.platform !== 'win32') rmSync(path, { force: true }) })
  return { socket: path, v: findVersion('cpp'), files: { 'main.cpp': '' } }
}
const ready = ['r', { v: 1, walls: WALLS, own: 1, base: 0, cores: [] }], bad = ['!', { why: INNER, log: INNER }], limits = { memory: 64, cpuMs: 100, wallMs: 100 }
const ended = { end: 'exit', code: 0, signal: null, cpuMs: 1, wallMs: 1, totalCpuMs: 1, memory: 1, rss: 1, text: '', stderr: '', stderrCut: false }

test('a room that cannot be locked: the message says so, the reason is for the log only', async (t) => {
  const e = await _openRaw(await straw(t, { o: bad })).catch((x) => x)
  assert.equal(e.code, 'NO_ROOM'); assert.equal(e.detail, INNER); assert.equal(e.log, INNER); clean(e, 'locked')
  const gone = await _openRaw(await straw(t, { o: 'gone' })).catch((x) => x); assert.equal(gone.code, 'NO_ROOM'); clean(gone, 'gone')
  const nobody = await _openRaw({ socket: '/run/sid-judge.sock.none', v: findVersion('cpp'), files: {} }).catch((x) => x)
  assert.equal(nobody.code, 'NO_ROOM'); assert.match(nobody.detail, /sid-judge/); clean(nobody, 'nobody')
  const half = await _openRaw(await straw(t, { o: ['r', { ...ready[1], walls: { ...WALLS, network: false } }] })).catch((x) => x); assert.equal(half.code, 'NO_ROOM'); clean(half, 'half')
  const noise = await _openRaw(await straw(t, { o: ['r', Buffer.from('{' + INNER)] })).catch((x) => x); assert.equal(noise.code, 'NO_ROOM'); clean(noise, 'noise')
  const { service, ...older } = WALLS; assert.equal(service, true)
  const old = await _openRaw(await straw(t, { o: ['r', { ...ready[1], walls: older }] })).catch((x) => x); assert.match(old.detail, /missing: service/)
})

test('a room that breaks while it compiles or runs: "broken", without the reason', async (t) => {
  for (const c of [bad, 'gone', ['C', Buffer.from('no JSON ' + INNER)], ['a', Buffer.from('x')], ['C', { ...ended, end: 'broken', why: INNER }]]) {
    const room = await _openRaw(await straw(t, { o: ready, c })), made = await room.compile(); await room.close()
    assert.equal(made.ok, false); assert.equal(made.end, 'broken'); assert.ok(made.detail); clean(made, 'compile')
  }
  for (const s of [bad, 'gone', ['d', Buffer.from('no JSON ' + INNER)], ['a', Buffer.from('x')], ['d', { ...ended, end: 'broken', why: INNER }]]) {
    const room = await _openRaw(await straw(t, { o: ready, c: ['C', ended], s })); assert.ok((await room.compile()).ok)
    const how = await room.start(limits).done; clean(how, 'run'); assert.equal(how.end, 'broken'); assert.ok(how.detail)
    const again = room.start(limits); clean(await again.done, 'after it'); clean(await again.usage(), 'usage'); await room.close()
  }
})

// systemd lets a fixed number of wardens in and turns away whoever comes after them. A warden that is still clearing up counts as well.
test('rooms opened and closed faster than their wardens leave: never more than four at once, and nobody is turned away', async (t) => {
  let now = 0, most = 0, hear = 0
  const path = process.platform === 'win32' ? 4266 : join(tmpdir(), `judge-slow-${process.pid}.sock`)      // a pipe of Windows can't be closed on one side only
  // It answers after a while, and hangs up 60 ms after the other side did. The last one never does.
  const server = createServer({ allowHalfOpen: true }, (s) => {
    now++; most = Math.max(most, now); let asked = false; s.on('error', () => {}); s.on('close', () => now--)
    s.on('data', () => { if (asked) return; asked = true; setTimeout(() => { const b = Buffer.from(JSON.stringify(ready[1])), h = Buffer.alloc(5); h.write('r'); h.writeUInt32BE(b.length, 1); s.write(Buffer.concat([h, b])) }, 20) })
    s.on('end', () => { hear++; if (!server.stuck) setTimeout(() => s.end(), 60) })
  })
  await new Promise((yes) => server.listen(path, yes)); t.after(() => { server.close(); if (process.platform !== 'win32') rmSync(path, { force: true }) })
  const there = async (n) => { for (let i = 0; i < 100 && now !== n; i++) await wait(10); assert.equal(now, n) }      // this side hears of the end a moment later
  const one = (signal) => _openRaw({ socket: path, v: findVersion('cpp'), files: {}, signal })
  const all = await Promise.all(Array.from({ length: 12 }, async () => { const room = await one(); await room.close(); return room }))
  assert.equal(most, 4)
  await Promise.all(all.map((r) => r.gone)); assert.equal(hear, 12); await there(0)
  // Taken back while it opens, one after the other: each of them still has a warden for a moment.
  most = 0; for (let i = 0; i < 18; i++) { const stop = new AbortController(), room = one(stop.signal).catch((e) => e); setTimeout(() => stop.abort(new Error('taken back')), 2); assert.equal((await room).message, 'taken back') }
  const next = await one(); assert.ok(most <= 4, `${most} at once`); await next.close(); await next.gone
  // Taken back while it waits for a place: the place goes to somebody else.
  const four = await Promise.all([one(), one(), one(), one()]), stop = new AbortController(), fifth = one(stop.signal).catch((e) => e), sixth = one()
  stop.abort(new Error('taken back')); assert.equal((await fifth).message, 'taken back'); await four[0].close(); const last = await sixth; await there(4)
  for (const r of [...four, last]) await r.close(); await Promise.all([...four, last].map((r) => r.gone)); await there(0)
  // A warden that never hangs up is left behind after five seconds, and its place is free again.
  server.stuck = true; const odd = await one(), from = Date.now(); await odd.close(); await odd.gone; assert.ok(Date.now() - from >= 4900 && Date.now() - from < 7000)
  server.stuck = false; for (const r of await Promise.all([one(), one(), one(), one()])) { await r.close(); await r.gone }
})

test('the state for the page and the list of languages: no path', async () => {
  const s = state(); clean(s, 'state'); clean({ list: listLanguages(s) }, 'list'); clean(await check(), 'check')
  clean(await open({ lang: 'cpp', files: { '../x': '' } }).catch((x) => x), 'files')
})

test('what the compilers and programs of every language say: no path of this server', { skip }, async () => {
  const own = [homedir(), process.cwd(), '/opt/sid-judge', '.sid-judge', '/home/', '/run/', '/state/', '/bundle', '/gvisor', '/box/']
  const no = (text, name) => { for (const p of own) assert.ok(!text.includes(p), `${name} says ${p}: ${text.slice(0, 600)}`) }
  const crash = { c: '#include <stdlib.h>\nint main(void) { abort(); }', cpp: '#include <stdexcept>\nint main() { throw std::runtime_error("x"); }', java: 'public class Main { public static void main(String[] a) { throw new RuntimeException("x"); } }',
    python: 'import json\njson.loads("{")', js: 'JSON.parse("{")', ts: 'JSON.parse("{")', rust: 'fn main() { panic!("x") }', go: 'package main\nfunc main() { panic("x") }', csharp: 'class P { static void Main() { throw new System.Exception("x"); } }', kotlin: 'fun main() { error("x") }' }
  for (const [lang, versions] of Object.entries(state().languages)) {
    const file = LANGUAGES.find((l) => l.id === lang).file
    let room = await open({ lang, version: versions[0], files: { [file]: 'this is ( no program' } })
    const made = await room.compile(); await room.close(); assert.equal(made.ok, false, lang); assert.ok(made.text, lang); no(made.text, `${lang}, compiler`); no(JSON.stringify(made), lang)
    room = await open({ lang, version: versions[0], files: { [file]: crash[lang] } })
    assert.ok((await room.compile()).ok, lang); const { how } = await once(room); await room.close()
    assert.ok(how.end === 'signal' || how.code !== 0, lang); no(JSON.stringify(how), `${lang}, program`)
  }
})

test('Node with its heap full and everything it keeps beside that: fits into the room', () => {
  for (const l of LANGUAGES.filter((x) => ['js', 'ts'].includes(x.id))) for (const v of l.versions) for (const memory of [64, 256, 512]) {
    const { run } = commandsOf({ ...v, lang: l, base: { held: 0, rss: 0 } }, memory), flags = run.argv.slice(1, -1), own = flags.filter((f) => f.startsWith('--max-'))
    const young = 3 * number(own.join(' '), /--max-semi-space-size=(\d+)/)
    assert.ok(memory + young <= run.memory, `${l.id}/${v.id}: ${memory} and ${young} MB, and the room has ${run.memory}`)
    const most = Number(execFileSync(process.execPath, [...own, '-p', "require('v8').getHeapStatistics().heap_size_limit / 1048576"]))
    assert.ok(most <= run.memory, `${l.id}/${v.id}: this Node would take ${most} MB, and the room has ${run.memory}`)
  }
})

test('the largest task in every language, in two rooms at once: both stay below what a room and all rooms may have', () => {
  const at = (path) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8'), warden = at('services/judge/room/warden.py'), setup = at('scripts/judge-setup.sh')
  const spare = number(warden, /^SPARE = (\d+)/m), behind = number(warden, /^BEHIND = (\d+) << 20/m), all = number(setup, /^MemoryMax=(3\d+)M$/m), one = number(setup, /^MemoryMax=(1\d+)M$/m)
  // The empty program of every version needs less than 60 MB, and gVisor, bubblewrap and the warden together less than 120. Both are larger than anything measured.
  const needs = (memory) => memory + (memory >> 5) + spare + behind + 120; let most = 0
  for (const l of LANGUAGES) for (const v of l.versions) {
    const c = commandsOf({ ...v, lang: l, base: { held: 60 << 20, rss: 0 } }, 512), room = Math.max(needs(c.run.memory), c.compile ? needs(c.compile.memory) : 0)
    assert.ok(room < one, `${l.id}/${v.id}: a room needs ${room} MB of ${one}`); assert.ok(2 * room < all, `${l.id}/${v.id}: two rooms need ${2 * room} MB of ${all}`); most = Math.max(most, room)
  }
  console.log(`  the largest room has ${most} MB of ${one}, two of them ${2 * most} of ${all}`)
})
