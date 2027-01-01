// What a visitor may get to see of a room: plain words, never a path of the server, the call of gVisor or its log.
// Runs everywhere: here a warden of straw speaks the worst, so that the room itself isn't needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:net'
import { readFileSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { _openRaw, check, open, state } from '../../../services/judge/room.js'
import { LANGUAGES, commandsOf, findVersion, listLanguages } from '../../../services/judge/languages.js'
import { once, skip } from './help.mjs'

const INNER = '/opt/sid-judge/gvisor/runsc --root /state --network=none /home/someone/.sid-judge /sys/fs/cgroup/x /run/sid-judge.sock'
const SERVER = /\/(opt|home|root|run|sys|etc|var|state|bundle|gvisor|room)\b|runsc|bwrap|sid-judge|--[a-z]+=|[A-Z]:\\/
const WALLS = Object.fromEntries(['kernel', 'network', 'readonly', 'apart', 'locked', 'held', 'limits', 'service'].map((k) => [k, true]))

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

test('the largest task in every language, in two rooms at once: both stay below what a room and all rooms may have', () => {
  const at = (path) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8'), warden = at('services/judge/room/warden.py'), setup = at('scripts/judge-setup.sh')
  const number = (text, what) => { const m = what.exec(text); assert.ok(m, String(what)); return Number(m[1]) }
  const spare = number(warden, /^SPARE = (\d+)/m), behind = number(warden, /^BEHIND = (\d+) << 20/m), all = number(setup, /^MemoryMax=(3\d+)M$/m), one = number(setup, /^MemoryMax=(1\d+)M$/m)
  // The empty program of every version needs less than 60 MB, and gVisor, bubblewrap and the warden together less than 120. Both are larger than anything measured.
  const needs = (memory) => memory + (memory >> 5) + spare + behind + 120; let most = 0
  for (const l of LANGUAGES) for (const v of l.versions) {
    const c = commandsOf({ ...v, lang: l, base: { held: 60 << 20, rss: 0 } }, 512), room = Math.max(needs(c.run.memory), c.compile ? needs(c.compile.memory) : 0)
    assert.ok(room < one, `${l.id}/${v.id}: a room needs ${room} MB of ${one}`); assert.ok(2 * room < all, `${l.id}/${v.id}: two rooms need ${2 * room} MB of ${all}`); most = Math.max(most, room)
  }
  console.log(`  the largest room has ${most} MB of ${one}, two of them ${2 * most} of ${all}`)
})
