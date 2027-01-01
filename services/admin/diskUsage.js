// Where the room on the disk went: one `du` over the whole file system, sorted
// into the groups of diskGroups.js. It only reads.
//
//   usage()             { supported, startedAt, error, result }, at once
//   measure({ again })  starts a measurement and says the same; does nothing while
//                       one runs, or while the last one is younger than KEEP_MS,
//                       unless `again`
//
// It can take minutes, so nobody waits for it: the page asks again. GNU du counts
// a file once, however many of its arguments lead to it. The arguments are sorted
// deepest first, so an inner folder is taken off the outer one.
//
// It runs without root, so some folders stay closed to it: `unreadable` says where.
// Only names written down in diskGroups.js leave this file. Other large things in a
// group become one part without a path, and a closed folder the nearest open name.

import { spawn } from 'child_process';
import fsp from 'fs/promises';
import os from 'os';
import { posix as path } from 'path';
import logger from '../../helpers/logger.js';
import { wrap } from '../editor/ffmpeg.js';
import { ITEMS } from '../care/items.js';
import { diskGroups, openNames, RESERVED, UNASSIGNED } from './diskGroups.js';

const KEEP_MS = 15 * 60_000;
const LIMIT_MS = 5 * 60_000;
const PARTS = 5;                       // the largest things inside a group
const PART_BYTES = 50 * 1024 * 1024;   // smaller ones are not worth a line
const PLACES = 40;                     // with folders that may not be read

const depth = (p) => (p === '/' ? 0 : p.split('/').length);

/** Room on the file system that holds `folder`; used and free add up to the total. */
export async function room(folder, statfs = fsp.statfs) {
  const s = await statfs(folder);
  const [size, blocks, bfree, bavail] = [s.bsize, s.blocks, s.bfree, s.bavail].map(Number);
  return { totalBytes: blocks * size, freeBytes: bavail * size, usedBytes: Math.max(0, blocks - bavail) * size, reservedBytes: Math.max(0, bfree - bavail) * size };
}

/** Calls `each` for every piece of a stream that ends with `end`. */
function pieces(stream, end, each) {
  let rest = '';
  stream.setEncoding('utf8');
  stream.on('data', (text) => { const all = (rest + text).split(end); rest = all.pop(); all.forEach(each); });
}

/** Runs du over the paths. Whatever it said before the time was up counts. */
function askDu(command, paths, open, limitMs, also) {
  return new Promise((resolve, reject) => {
    const [bin, ...args] = [...command, '-x', '-0', '-a', '-d1', '-B1', '--', ...paths];
    const child = spawn(bin, args, { env: { PATH: process.env.PATH, LC_ALL: 'C' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const wanted = new Set(paths);
    const sizes = new Map(); const inside = new Map(); const closed = [];
    let late = false; let words = '';
    const timer = setTimeout(() => { late = true; child.kill('SIGKILL'); }, limitMs);
    pieces(child.stdout, '\0', (line) => {
      const tab = line.indexOf('\t'); const bytes = Number(line.slice(0, tab)); const name = line.slice(tab + 1);
      if (tab < 1 || !Number.isFinite(bytes)) return;
      if (wanted.has(name)) { sizes.set(name, bytes); return; }
      if (also.has(name)) sizes.set(name, bytes);
      if (bytes < PART_BYTES) return;
      const parent = path.dirname(name);
      if (!inside.has(parent)) inside.set(parent, { named: [], count: 0, sizeBytes: 0 });
      const found = inside.get(parent);
      if (open.has(name)) found.named.push({ path: name, sizeBytes: bytes }); else { found.count += 1; found.sizeBytes += bytes; }
    });
    pieces(child.stderr, '\n', (line) => {
      const name = /cannot (?:read directory|access|open) (['"])(.+)\1: Permission denied/.exec(line)?.[2];
      if (name) closed.push(name); else if (!/No such file/.test(line)) words = line.replace(/(['"]).*\1/, 'a file').slice(0, 200);
    });
    child.on('error', (err) => { clearTimeout(timer); reject(err); });
    child.on('close', () => {
      clearTimeout(timer);
      if (!sizes.size && !late) reject(new Error(words || 'du said nothing')); else resolve({ sizes, inside, closed, late });
    });
  });
}

export function makeDiskUsage({ platform = process.platform, app = process.cwd(), home = os.homedir(), groups = diskGroups({ app, home }), names = openNames({ app, home }), command = () => [...wrap(19), 'du'], statfs = fsp.statfs, stat = fsp.lstat, limitMs = LIMIT_MS, now = Date.now } = {}) {
  const supported = platform === 'linux';
  let startedAt = null; let error = null; let result = null; let running = null;

  const open = new Set([...names, ...groups.flatMap((g) => g.paths)]);
  // What can be cleaned from the settings and is large (services/care).
  const care = ITEMS.filter((i) => i.measured).map((i) => [i.id, i.measured.map((p) => path.join(home, p))]);
  const nearest = (p) => { let at = p; while (!open.has(at) && at !== path.dirname(at)) at = path.dirname(at); return at; };
  const short = (p) => (p === home || p.startsWith(`${home}/`) ? `~${p.slice(home.length)}` : p);

  async function work() {
    const started = now();
    const folder = path.join(app, 'data');
    const { dev } = await stat(folder);
    // Only what exists, and only on the same file system: another one has its own room.
    const there = new Set(); const hidden = [];
    for (const p of new Set(groups.flatMap((g) => g.paths))) {
      try { if ((await stat(p)).dev === dev) there.add(p); } catch (err) { if (err.code === 'EACCES') hidden.push(p); }
    }
    const paths = [...there].sort((a, b) => depth(b) - depth(a));
    const { sizes, inside, closed, late } = await askDu(command(), paths, open, limitMs, new Set(care.flatMap(([, all]) => all)));
    const space = await room(folder, statfs);
    const unreadable = [...new Set([...hidden, ...closed])];
    const places = new Map();          // open name → closed folders in it, 0 when it is closed itself
    for (const p of unreadable) { const at = nearest(p); places.set(at, (places.get(at) || 0) + (at === p ? 0 : 1)); }

    const list = [];
    for (const { paths: all, ...g } of groups) {
      const mine = all.filter((p) => there.has(p) || hidden.includes(p));
      if (!mine.length) continue;
      const { named, ...others } = inside.get(mine[0]) || { named: [] };
      const parts = (mine.length > 1 ? mine.map((p) => ({ path: p, sizeBytes: sizes.get(p) || 0 })).filter((p) => p.sizeBytes >= PART_BYTES) : named)
        .sort((a, b) => b.sizeBytes - a.sizeBytes).slice(0, PARTS).map((p) => ({ ...p, path: short(p.path) }));
      if (mine.length === 1 && others.count) parts.push({ path: null, ...others });
      list.push({
        ...g, canGo: g.kind === 'go', paths: mine.map(short),
        sizeBytes: mine.reduce((sum, p) => sum + (sizes.get(p) || 0), 0),
        closed: mine.filter((p) => unreadable.includes(p)).map(short),
        measured: mine.every((p) => sizes.has(p) || hidden.includes(p)),
        parts,
      });
    }
    const extra = (g, sizeBytes) => ({ ...g, canGo: false, sizeBytes, closed: [], measured: true, parts: [] });
    if (space.reservedBytes) list.push(extra(RESERVED, space.reservedBytes));
    // Files that went away during the measurement can make the parts larger than the whole.
    const found = list.reduce((sum, g) => sum + g.sizeBytes, 0);
    const usedBytes = Math.max(space.usedBytes, found);
    list.push(extra(UNASSIGNED, usedBytes - found));

    result = {
      measuredAt: new Date(now()).toISOString(), tookMs: now() - started, complete: !late,
      totalBytes: space.totalBytes, usedBytes, freeBytes: Math.max(0, space.totalBytes - usedBytes),
      canGoBytes: list.reduce((sum, g) => sum + (g.canGo ? g.sizeBytes : 0), 0),
      groups: list.sort((a, b) => b.sizeBytes - a.sizeBytes),
      care: Object.fromEntries(care.map(([id, all]) => [id, all.reduce((sum, p) => sum + (sizes.get(p) || 0), 0)])),
      unreadable: [...places].slice(0, PLACES).map(([p, inner]) => ({ path: short(p), inside: inner })), unreadableCount: unreadable.length,
    };
    logger.info(`disk measured in ${result.tookMs} ms${late ? ', stopped before the end' : ''}`);
  }

  const usage = () => ({ supported, startedAt, error, result });
  function measure({ again = false } = {}) {
    const fresh = result && now() - Date.parse(result.measuredAt) < KEEP_MS;
    if (!supported || running || (fresh && !again)) return usage();
    startedAt = new Date(now()).toISOString(); error = null;
    running = work()
      .catch((err) => { logger.warn(`disk not measured: ${err.message}`); error = 'The disk could not be measured just now. Try again in a minute.'; })
      .finally(() => { running = null; startedAt = null; });
    return usage();
  }
  return { usage, measure, done: () => running };
}

export const diskUsage = makeDiskUsage();
