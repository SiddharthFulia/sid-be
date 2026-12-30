// Reads JSON the way language models write it: inside a code fence, with words
// around it, with comments, with a comma too many or missing, or cut off in the
// middle. What was finished is kept, a last item that was not is left out.
//
//   readJson('```json\n{"shapes":[{"a":1},{"a":2},{"a"') → { value: { shapes: [{ a: 1 }, { a: 2 }] }, whole: false }
//
// Only the words are read here. Whether they are what was asked for is up to
// the caller, who has to check every field.

const MAX_CHARS = 200_000;
const MAX_DEPTH = 40;
const STARTS = 20;            // braces in the words before the answer

const SPACE = /(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))+/y;
const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/iy;
const WORD = /[#\p{L}_$][\p{L}\p{N}_$-]*/uy;
const WORDS = { true: true, false: false, null: null, True: true, False: false, None: null, undefined: null, NaN: null, Infinity: null };
const ESCAPES = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f' };
const CUT = Symbol('the text ends inside this value');

function reader(s, start) {
  let at = start;
  const take = (pattern) => { pattern.lastIndex = at; const found = pattern.exec(s)?.[0]; if (found) at += found.length; return found; };
  const next = () => { take(SPACE); return s[at]; };

  function string(quote) {
    let out = '';
    for (at += 1; at < s.length; at += 1) {
      if (s[at] === quote) { at += 1; return out; }
      if (s[at] !== '\\') { out += s[at]; continue; }
      const c = s[at += 1];
      const code = c === 'u' && /^[\da-f]{4}$/i.test(s.slice(at + 1, at + 5));
      if (code) { out += String.fromCharCode(parseInt(s.slice(at + 1, at + 5), 16)); at += 4; } else out += ESCAPES[c] ?? c ?? '';
    }
    return CUT;
  }

  // A number or word that touches the end may have had more to it.
  const plain = (found, value) => (at < s.length ? value : found && CUT);

  /** → { value, whole }, or null where no value starts. */
  function value(depth) {
    const c = next();
    if (c === '{' || c === '[') return depth < MAX_DEPTH ? (c === '{' ? object : array)(depth + 1) : null;
    if (c === '"' || c === "'") { const v = string(c); return { value: v, whole: v !== CUT }; }
    const number = take(NUMBER);
    const word = !number && take(WORD);
    if (!number && !word) return null;
    const v = plain(number || word, number ? Number(number) : word in WORDS ? WORDS[word] : word);
    return { value: v, whole: v !== CUT };
  }

  function array(depth) {
    const list = [];
    for (at += 1; ;) {
      const c = next();
      if (c === undefined) return { value: list, whole: false };
      if (c === ']') { at += 1; return { value: list, whole: true }; }
      if (c === '}') return { value: list, whole: true };              // forgot its ]
      const item = value(depth);
      if (!item) at += 1;                                              // a comma, or a sign that means nothing
      else if (item.whole) list.push(item.value);
    }
  }

  function object(depth) {
    const made = {};
    for (at += 1; ;) {
      const c = next();
      if (c === undefined) return { value: made, whole: false };
      if (c === '}') { at += 1; return { value: made, whole: true }; }
      if (c === ']' || c === '{') return { value: made, whole: true }; // forgot its }
      const key = c === '"' || c === "'" ? string(c) : take(WORD);
      if (key === CUT) return { value: made, whole: false };
      if (key === undefined) { at += 1; continue; }
      if (next() === undefined) return { value: made, whole: false };
      if (s[at] !== ':') continue;
      at += 1;
      const got = value(depth);
      // A list that was cut off still has its finished items.
      if (got && got.value !== CUT && key !== '__proto__') made[key] = got.value;
      if (got && !got.whole) return { value: made, whole: false };
    }
  }

  return () => value(0);
}

/** The first object in a text → { value, whole }, or null when there is none. */
export function readJson(text) {
  const s = String(text ?? '').slice(0, MAX_CHARS);
  try {
    const value = JSON.parse(s);
    return value && !Array.isArray(value) && typeof value === 'object' && Object.keys(value).length ? { value, whole: true } : null;
  } catch { /* not the way it should be: read it below */ }
  for (let at = s.indexOf('{'), i = 0; at >= 0 && i < STARTS; at = s.indexOf('{', at + 1), i += 1) {
    const got = reader(s, at)();
    if (got && Object.keys(got.value).length) return got;
  }
  return null;
}
