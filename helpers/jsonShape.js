// Is this JSON worth reading? A few hundred KB of nothing but brackets keep a parser busy for
// longer than everything a page sends. Texts are jumped over, so what somebody wrote doesn't
// count, and a picture of 30 MB is one jump.

const QUOTE = 34, BACKSLASH = 92, TEXT = 1, OPEN = 2, CLOSE = 3, NEXT = 4;
const KIND = new Uint8Array(256);       // 0: nothing to count. One look each, for there can be 50 million
for (const [signs, kind] of [['"', TEXT], ['[{', OPEN], [']}', CLOSE], [',', NEXT]]) for (const sign of signs) KIND[sign.charCodeAt(0)] = kind;

/** Where the text ends that begins at `from`, or -1. */
export function endOfText(buf, from) {
  let at = buf.indexOf(QUOTE, from + 1);
  while (at > 0) {
    let back = at;
    while (buf[back - 1] === BACKSLASH) back -= 1;
    if ((at - back) % 2 === 0) return at;
    at = buf.indexOf(QUOTE, at + 1);
  }
  return -1;
}

/** More than `deep` brackets inside each other, or more than `parts` things in all? */
export function isTangled(buf, { deep, parts }) {
  let inside = 0, seen = 0;
  for (let i = 0; i < buf.length; i += 1) {
    const kind = KIND[buf[i]];
    if (kind === 0) continue;
    if (kind === TEXT) { i = endOfText(buf, i); if (i < 0) return false; }      // never closed: the parser says so at once
    else if (kind === OPEN) { inside += 1; seen += 1; if (inside > deep) return true; }
    else if (kind === CLOSE) inside -= 1;
    else seen += 1;
    if (seen > parts) return true;
  }
  return false;
}
