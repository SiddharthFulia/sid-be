// Are the answers of two copies of the server the same? Both were kept by standstill.mjs with --keep, from the same data.
//
//   node tests/load/answers.mjs before.json after.json [once-more-before.json]
//
// Times of day, how long something took, ids made anew and links that open one file differ from one second to the next:
// calm() takes them out. What differs between two runs of the same server, given as the third file, is left out too, and told:
// only the very fields that differ there, looked at for each route.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const calm = (text) => text
  .replace(/\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(\.\d+)?Z?/g, 'TIME').replace(/\b1[78]\d{11}\b/g, 'MS').replace(/\b1[78]\d{8}\b/g, 'S')
  .replace(/([?&]t=)[\w.-]+/g, '$1').replace(/"token":"[^"]+"/g, '"token":"…"').replace(/:\d{4,5}\/api/g, ':PORT/api').replace(/sid-be-load-\w+/g, 'HOME')
  .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, 'UUID').replace(/\b[0-9a-f]{24}\b/g, 'ID').replace(/\b[a-z]{2,6}_\d{13}_[0-9a-f]{6,12}\b/g, 'ID').replace(/\b(mem|doc|msg|run|sum)_[0-9a-f]{8}-[0-9a-f]{3}\b/g, '$1_ID').replace(/"(elapsedMs|durationMs|assembleMs|tookMs|elapsed_ms|runtime_ms|cacheAgeSec|contextSize)":[\d.]+/g, '"$1":0').replace(/\bstandstillm[a-z0-9]+\b/g, 'PLAYER').replace(/"(matchId|id)":"[a-z0-9]{5}"(?=,"(whiteSession|status)")/g, '"$1":"MATCH"')
  // What a file takes on the disk, and how much is free there.
  .replace(/"(sizeBytes|trackedBytes|freeBytes|usedBytes)":\d+/g, '"$1":0')
  // How often each address was called in the last minutes: by the clock.
  .replace(/,"minutes":\[[\d,]+\]/g, '')
  // One of several words of praise after a puzzle.
  .replace(/("counted":(?:true|false),"message":)"[^"]+"/g, '$1"PRAISE"');

const HEADERS = ['content-type', 'cache-control', 'content-encoding', 'vary', 'x-cache-hit', 'accept-ranges', 'content-range', 'x-node-count', 'x-edge-count', 'retry-after', 'location', 'content-disposition'];
/** What is different between two answers, or null. */
function unlike(a, b) {
  if (a.status !== b.status) return [`status ${a.status}, now ${b.status}`, (b.text ?? '').slice(0, 200)];
  // How long to wait is counted from a moment: that it is said is enough.
  const at = (x, h) => (h === 'retry-after' ? h in x.headers : x.headers[h]);
  const heads = HEADERS.filter((h) => at(a, h) !== at(b, h)).map((h) => `${h}: ${a.headers[h]}, now ${b.headers[h]}`);
  if (heads.length) return [heads.join('; '), ''];
  if (a.hash === b.hash) return null;
  if (a.text === null || b.text === null) return ['the words, in a large answer', ''];
  let i = 0; while (a.text[i] === b.text[i]) i++;
  return ['the words', `${a.text.slice(Math.max(0, i - 40), i + 60)}  now  ${b.text.slice(Math.max(0, i - 40), i + 60)}`];
}

const read = (text) => { const one = (t) => { try { return JSON.parse(t); } catch { return t; } }; const all = one(text); return typeof all === 'string' ? all.split('\n').map((line) => one(line.replace(/^data: /, ''))) : all; };
/** The fields that differ, such as `.data.items[].id`. */
function fields(x, y, at = '', out = new Set()) {
  if (x === y) return out;
  if (!x || !y || typeof x !== 'object' || typeof y !== 'object' || Array.isArray(x) !== Array.isArray(y)) return out.add(at || 'all of it');
  const list = Array.isArray(x);
  if (list && x.length !== y.length) out.add(`${at}[] how many`);
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (k in x && k in y) fields(x[k], y[k], list ? `${at}[]` : `${at}.${k}`, out); else if (!list) out.add(`${at}.${k} there or not`);
  return out;
}
const between = (a, b) => (a.status !== b.status ? new Set(['status']) : a.hash === b.hash ? new Set() : a.text === null || b.text === null ? new Set(['a large answer']) : fields(read(a.text), read(b.text)));
const routeOf = (name) => name.replace(/^\d+ /, '').replace(/ \w+$/, '');

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [before, after, again] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
  const moving = new Map();      // route: the fields that differ between two runs of the old one
  for (const [name, a] of Object.entries(again ? before : {})) if (again[name]) { const r = routeOf(name); if (!moving.has(r)) moving.set(r, new Set()); for (const f of between(a, again[name])) moving.get(r).add(f); }
  let same = 0, always = 0; const other = [], missing = [];
  for (const [name, a] of Object.entries(before)) {
    if (!after[name]) { missing.push(name); continue; }
    const what = unlike(a, after[name]);
    if (!what) { same++; continue; }
    const more = [...between(a, after[name])].filter((f) => !moving.get(routeOf(name))?.has(f));
    if (again?.[name] && what[0].startsWith('the words') && !more.length) always++; else other.push([name, `${what[0]}${more.length ? ` in ${more.slice(0, 6).join(', ')}` : ''}`, what[1]]);
  }
  console.log(`${same} answers are the same, ${other.length} are not${always ? `, ${always} are never the same twice` : ''}${missing.length ? `, ${missing.length} were not asked` : ''}`);
  for (const [name, what, more] of other) console.log(`  ${name}\n      ${what}  ${more.replace(/\s+/g, ' ')}`);
  process.exit(other.length ? 1 : 0);
}
