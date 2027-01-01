// How long does each start of each program take until it is ready, and if it takes too long: where is it?
//
// Inside (preload.mjs calls beginClock in the three programs): a line for every step of the start goes into
// <run>/starts/<number of the process>-<its birth>.txt, each with the time:
//   L  a file was loaded        <  a module of ours begins to run        >  it has run to its end
//   S  the program wrote this   R  it is ready: the line in its log that says so
// Written at once and not kept in memory, so that it is there even when the program stands still for good.
// Outside (stand.mjs): the longest starts with the longest pause in each, and a look into one that hangs.

import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const ROOT = new URL('../../', import.meta.url).href;
/** What each program writes when it does what it is there for. */
const READY = /\[editor\] worker ready|Server running on port|\[consumer\] connected/;
const short = (url) => (url.includes('/node_modules/') ? `node_modules/${url.split('/node_modules/').pop()}` : url.startsWith(ROOT) ? url.slice(ROOT.length) : url.split('/').slice(-2).join('/')).split('?')[0];

// ── Inside ──────────────────────────────────────────────────────

/** Is this one of the three, and not a child of it that has the same settings? At this moment PM2's own file still stands in front of ours. */
export const isProgram = (file = process.argv[1] ?? '') => /(^|[\\/])(ProcessContainerFork|server|videoEditor|consumers[\\/]index)\.js$/.test(file);

export function beginClock({ run, app }) {
  const folder = path.join(run, 'starts'), { writeSync, closeSync, readFileSync, rmSync, writeFileSync } = fs, born = Math.round(performance.timeOrigin);
  fs.mkdirSync(folder, { recursive: true });
  let fd = fs.openSync(path.join(folder, `${process.pid}-${born}.txt`), 'a');
  const mark = (kind, text = '') => { if (fd !== null) try { writeSync(fd, `${Date.now()} ${kind} ${String(text).replace(/\s*\n\s*/g, ' | ').slice(0, 400)}\n`); } catch { /* a full disk belongs to the test */ } };
  mark('B', app);
  globalThis.stressClock = mark;
  registerHooks({
    load(url, context, next) {
      const r = next(url, context);
      if (fd === null) return r;
      mark('L', short(url));
      if (r.format !== 'module' || r.source == null || url.includes('/node_modules/') || !url.startsWith('file:')) return r;
      const words = typeof r.source === 'string' ? r.source : Buffer.from(r.source).toString('utf8'), name = JSON.stringify(short(url));
      return words.startsWith('#!') ? r : { ...r, source: `globalThis.stressClock('<',${name});${words}\n;globalThis.stressClock('>',${name});` };
    },
  });
  // Somebody outside wants to know what it waits for. Without the variables of the system: they belong to nobody.
  const wish = path.join(folder, `${process.pid}.wish`), asked = setInterval(() => {
    try { readFileSync(wish); rmSync(wish, { force: true }); } catch { return; }
    process.report.excludeNetwork = true; process.report.excludeEnv = true;
    const { libuv = [], resourceUsage = {} } = process.report.getReport(), where = (e) => e && (e.ip4 ?? e.ip6 ?? e.host) && `${e.ip4 ?? e.ip6 ?? e.host}:${e.port}`;
    const holds = libuv.filter((h) => h.is_active && !['loop', 'async', 'check', 'prepare', 'idle'].includes(h.type)).map((h) => [h.type, h.is_referenced === false && 'holds nothing up', h.firesInMsFromNow !== undefined && `in ${h.firesInMsFromNow} ms`, h.repeat && `every ${h.repeat} ms`, where(h.remoteEndpoint) && `to ${where(h.remoteEndpoint)}`, h.pid && `process ${h.pid}`, h.fd !== undefined && `file ${h.fd}`].filter(Boolean).join(' '));
    writeFileSync(path.join(folder, `${process.pid}.answer`), JSON.stringify({ holds, waits: process.getActiveResourcesInfo(), cpu: resourceUsage.cpuConsumptionPercent ?? null }));
  }, 50).unref();
  const ready = () => { mark('R'); clearInterval(asked); if (fd !== null) closeSync(fd); fd = null; };
  for (const s of [process.stdout, process.stderr]) { const { write } = s; s.write = function said(what, ...rest) { if (fd === null) return write.call(this, what, ...rest); const text = String(what); mark('S', text.trim()); const r = write.call(this, what, ...rest); if (READY.test(text)) ready(); return r; }; }
}

// ── Outside ─────────────────────────────────────────────────────

const step = ([, kind, text]) => `${{ B: 'the birth', L: 'loaded', '<': 'begun', '>': 'finished', S: 'wrote', R: 'ready' }[kind]}${text ? ` ${text.slice(0, 110)}` : ''}`;
const linesOf = (file) => { try { return fs.readFileSync(file, 'utf8').split('\n').map((l) => /^(\d+) (\S) (.*)$/.exec(l)?.slice(1)).filter(Boolean).map(([at, ...rest]) => [Number(at), ...rest]); } catch { return []; } };

/** One start: { app, pid, born, took, loaded, pause, open, said }. took is null as long as it isn't ready. */
export function startOf(file) {
  const [, pid, born] = /(\d+)-(\d+)\.txt$/.exec(file).map(Number), lines = linesOf(file), running = new Set(), all = [[born, 'B', ''], ...lines];
  let pause = { ms: 0, from: null, to: null };
  for (let i = 1; i < all.length; i += 1) {
    const [at, kind, text] = all[i];
    if (at - all[i - 1][0] > pause.ms) pause = { ms: at - all[i - 1][0], from: step(all[i - 1]), to: step(all[i]) };
    if (kind === '<') running.add(text); else if (kind === '>') running.delete(text);
  }
  const ready = lines.find(([, kind]) => kind === 'R');
  return { app: lines[0]?.[2] ?? '?', pid, born, took: ready ? ready[0] - born : null, loaded: lines.filter(([, k]) => k === 'L').length, last: lines.at(-1) ? { at: lines.at(-1)[0], what: step(lines.at(-1)) } : null, pause, open: [...running], said: lines.filter(([, k]) => k === 'S').map(([, , text]) => text) };
}
export const startsIn = (run) => { const folder = path.join(run, 'starts'); try { return fs.readdirSync(folder).filter((f) => f.endsWith('.txt')).map((f) => startOf(path.join(folder, f))).sort((a, b) => a.born - b.born); } catch { return []; } };
/** Ready or not, without reading the whole file. */
export const isReady = (file) => { try { const fd = fs.openSync(file, 'r'); try { const { size } = fs.fstatSync(fd), b = Buffer.alloc(Math.min(size, 60)); fs.readSync(fd, b, 0, b.length, size - b.length); return /\d R \n$/.test(b.toString('utf8')); } finally { fs.closeSync(fd); } } catch { return false; } };

const secs = (ms) => (ms / 1000).toFixed(1);
/** For the end of a run. `made`: times in which the test itself kept programs from starting, { from, to, why }. */
export function tellStarts(starts, { zero = 0, made = [] } = {}) {
  if (!starts.length) return ['No start was timed: the clock did not run in any program.'];
  const why = (s) => made.find((m) => s.born >= m.from - 1000 && s.born <= (m.to ?? Infinity))?.why, out = [], own = starts.filter((s) => !why(s));
  for (const app of [...new Set(starts.map((s) => s.app))].sort()) {
    const mine = own.filter((s) => s.app === app), took = mine.filter((s) => s.took !== null).map((s) => s.took).sort((a, b) => a - b), never = mine.length - took.length, rest = starts.filter((s) => s.app === app).length - mine.length;
    out.push(`${app}: ${took.length} starts${took.length ? `, ready after ${secs(took[took.length >> 1])} s as a rule and ${secs(took.at(-1))} s at most` : ''}${never ? `; ${never} never got ready` : ''}${rest ? `; ${rest} more while the test kept them from it` : ''}`);
  }
  const longest = own.filter((s) => s.took !== null).sort((a, b) => b.took - a.took).slice(0, 10);
  if (longest.length) out.push('The longest ten:', ...longest.map((s) => `  ${secs(s.took).padStart(5)} s  ${s.app}, ${Math.round((s.born - zero) / 1000)} s after the beginning; its longest pause ${secs(s.pause.ms)} s, from "${s.pause.from}" to "${s.pause.to}"`));
  return out;
}

/** What a process does that doesn't even answer: where its code stands. For GitHub's machine only, because it is reached by its number. */
async function stackOf(pid) {
  let ws = null, frames = '';
  try {
    process.kill(pid, 'SIGUSR1');                       // Node opens its door for a debugger, also when its own code never pauses
    let list = null; for (let i = 0; i < 20 && !list; i += 1) { await sleep(100); list = await fetch('http://127.0.0.1:9229/json/list', { signal: AbortSignal.timeout(1000) }).then((r) => r.json(), () => null); }
    if (!list?.[0]) return 'and it opens no door for a debugger';
    ws = new WebSocket(list[0].webSocketDebuggerUrl);
    return await new Promise((done) => {
      const late = setTimeout(() => done('and it does not stop for a debugger: it stands in something outside of JavaScript'), 8000);
      ws.onerror = () => done('and the debugger was turned away');
      ws.onopen = () => { ws.send('{"id":1,"method":"Debugger.enable"}'); ws.send('{"id":2,"method":"Debugger.pause"}'); };
      ws.onmessage = ({ data }) => {
        const m = JSON.parse(data); if (m.id === 4) done(m.result?.result?.value === pid ? frames : 'and the open door for a debugger belongs to another process'); if (m.method !== 'Debugger.paused') return;
        clearTimeout(late); ws.send('{"id":4,"method":"Runtime.evaluate","params":{"expression":"process.pid"}}'); ws.send('{"id":3,"method":"Debugger.resume"}');
        frames = (`it stands in ${m.params.callFrames.slice(0, 8).map((f) => `${f.functionName || 'the file itself'} (${short(f.url)}:${f.location.lineNumber + 1})`).join(' < ')}`);
      };
    });
  } catch (err) { return `and could not be looked into: ${err.message}`; } finally { ws?.close(); }
}

/** One that should long be ready: what it has written, how far it came and what it waits for. */
export async function lookInto(run, { app, pid, real = false }) {
  const out = [], s = startsIn(run).filter((x) => (pid ? x.pid === pid : x.app === app)).at(-1), folder = path.join(run, 'starts');
  if (!pid) out.push(`${app}: it does not run at this moment${s ? '. Its last start' : ' and has never begun'}`);
  if (!s) { if (pid) out.push(`${app} ${pid}: not one line of its start, so Node itself has not come as far as our first file`); }
  else {
    out.push(`${app} ${s.pid}: born ${secs(Date.now() - s.born)} s ago, ${s.loaded} files loaded; the last thing it did, ${secs(Date.now() - (s.last?.at ?? s.born))} s ago: ${s.last?.what ?? 'nothing'}`);
    out.push(`  begun and not finished: ${s.open.join(', ') || 'no module'}`, `  it has written: ${s.said.slice(-4).join(' || ').slice(0, 600) || 'nothing'}`);
  }
  if (!pid) return out;
  const answer = path.join(folder, `${pid}.answer`), wish = path.join(folder, `${pid}.wish`);
  if (s && s.took === null) {
    fs.rmSync(answer, { force: true }); fs.writeFileSync(wish, '');
    let r = null; for (let i = 0; i < 60 && !r; i += 1) { await sleep(50); try { r = JSON.parse(fs.readFileSync(answer, 'utf8')); } catch { /* not yet */ } }
    if (r) out.push(`  it answers and waits for: ${[...new Set(r.waits)].join(', ') || 'nothing'}; open: ${r.holds.join(' | ').slice(0, 900) || 'nothing'}; processor ${r.cpu === null ? '?' : Number(r.cpu).toFixed(1)} %`);
    else { fs.rmSync(wish, { force: true }); out.push(`  it does not answer, so its own code does not pause${real ? `: ${await stackOf(pid)}` : ''}`); }
  }
  if (process.platform === 'linux') {
    const read = (f) => { try { return fs.readFileSync(`/proc/${pid}/${f}`, 'utf8').trim(); } catch { return ''; } };
    out.push(`  the system says: ${/^State:\s*(.*)$/m.exec(read('status'))?.[1] ?? 'it is gone'}, ${read('wchan') || 'no word'}; locks: ${(() => { try { return fs.readFileSync('/proc/locks', 'utf8').split('\n').filter((l) => l.split(/\s+/)[4] === String(pid)).length; } catch { return '?'; } })()}`);
  }
  return out;
}
