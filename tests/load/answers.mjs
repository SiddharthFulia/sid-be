// Are the answers of two copies of the server the same? Both were kept by standstill.mjs with --keep, from the same data.
//
//   node tests/load/answers.mjs before.json after.json [once-more-before.json]
//
// Times of day, how long something took, ids made anew and links that open one file differ from one second to the next:
// calm() takes them out. What differs between two runs of the same server, given as the third file, is left out too, and told.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const calm = (text) => text
  .replace(/\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(\.\d+)?Z?/g, 'TIME').replace(/\b1[78]\d{11}\b/g, 'MS').replace(/\b1[78]\d{8}\b/g, 'S')
  .replace(/([?&]t=)[\w.-]+/g, '$1').replace(/"token":"[^"]+"/g, '"token":"…"').replace(/:\d{4,5}\/api/g, ':PORT/api').replace(/sid-be-load-\w+/g, 'HOME')
  .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, 'UUID').replace(/\b[0-9a-f]{24}\b/g, 'ID').replace(/\b[a-z]{2,6}_\d{13}_[0-9a-f]{6,12}\b/g, 'ID').replace(/\b(mem|doc|msg|run|sum)_[0-9a-f]{8}-[0-9a-f]{3}\b/g, '$1_ID').replace(/"(elapsedMs|durationMs|assembleMs|tookMs|elapsed_ms|runtime_ms|cacheAgeSec|contextSize)":[\d.]+/g, '"$1":0').replace(/\bstandstillm[a-z0-9]+\b/g, 'PLAYER').replace(/"(matchId|id)":"[a-z0-9]{5}"(?=,"(whiteSession|status)")/g, '"$1":"MATCH"');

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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [before, after, again] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
  let same = 0, always = 0; const other = [], missing = [];
  for (const [name, a] of Object.entries(before)) {
    if (!after[name]) { missing.push(name); continue; }
    const what = unlike(a, after[name]);
    if (!what) same++; else if (again?.[name] && unlike(a, again[name])?.[0] === what[0]) always++; else other.push([name, ...what]);
  }
  console.log(`${same} answers are the same, ${other.length} are not${always ? `, ${always} are never the same twice` : ''}${missing.length ? `, ${missing.length} were not asked` : ''}`);
  for (const [name, what, more] of other) console.log(`  ${name}\n      ${what}  ${more.replace(/\s+/g, ' ')}`);
  process.exit(other.length ? 1 : 0);
}
