// Is this JSON worth reading? A few hundred KB of nothing but brackets keep a parser busy for
// longer than everything a page sends. Texts are jumped over, so what somebody wrote doesn't
// count, and a picture of 30 MB is one jump.

const QUOTE = 34, COMMA = 44, OPEN = [91, 123], CLOSE = [93, 125], BACKSLASH = 92;

/** Where the text ends that begins at `from`, or -1. */
function endOfText(buf, from) {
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
    const c = buf[i];
    if (c === QUOTE) { i = endOfText(buf, i); if (i < 0) return false; }      // never closed: the parser says so at once
    else if (OPEN.includes(c)) { inside += 1; seen += 1; if (inside > deep) return true; }
    else if (CLOSE.includes(c)) inside -= 1;
    else if (c === COMMA) seen += 1;
    if (seen > parts) return true;
  }
  return false;
}
