// A whole program in Java. The room starts the class Main of Main.java, but people call their class as they like, and Java
// itself doesn't mind when somebody starts a single file. So any other first class gets a small Main beside it, and where it
// speaks of its own file that is called Main.java again: a line in a message is always a line of the visitor.

const WORDS = /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*|"""[\s\S]*?(?:"""|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?/g;
const blank = (s) => s.replace(/[^\n]/g, ' ');
const same = (text) => text;

/** The first class of a file, or the first that has a main: { name, call }. call is null without a main. loose: the places of what only fits a file of that name. */
function look(code) {
  const plain = code.replace(WORDS, blank), types = [], loose = [];
  let depth = 0;
  for (const m of plain.matchAll(/[{}]|\b(?:class|interface|enum|record)\s+([\p{L}_$][\p{L}\p{N}_$]*)|\bpublic\b|\bpackage\s[^;{}]{1,300};/gu)) {
    if (m[0] === '{') depth += 1;
    else if (m[0] === '}') { depth = Math.max(0, depth - 1); if (!depth && types.length) types.at(-1).to ??= m.index; } else if (depth) continue;
    else if (m[1]) types.push({ name: m[1], from: m.index, to: null }); else loose.push([m.index, m[0].length]);
  }
  for (const type of types) {
    const body = plain.slice(type.from, type.to ?? undefined), main = /\bvoid\s+main\s*\(([^()]*)\)/.exec(body);
    if (!main) continue;
    const fixed = /\bstatic\s[\w\s]*$/.test(body.slice(Math.max(0, main.index - 80), main.index));
    return { name: type.name, call: `${fixed ? type.name : `new ${type.name}()`}.main(${main[1].trim() ? 'a' : ''})`, loose };
  }
  return { name: types[0]?.name, call: null, loose };
}

/** { files, said }: what goes into the room, and said(text) for everything that comes out of it about these files. */
export function javaFiles(code) {
  const { name, call, loose } = look(code);
  // Without any class there is nothing to start: then the newest Java makes one of it, and the others say what is missing.
  if (!name || name.length > 200) return { files: { 'Main.java': code }, said: same };
  const parts = [];
  let done = 0;
  for (const [at, long] of loose) { parts.push(code.slice(done, at), blank(code.slice(at, at + long))); done = at + long; }
  const text = parts.join('') + code.slice(done);
  if (name === 'Main') return { files: { 'Main.java': text }, said: same };
  const main = call ? `throws Throwable { ${call}; }` : `{ Class<?> it = ${name}.class; System.err.println("error: can't find main(String[]) method in class: ${name}"); System.exit(1); }`;
  const small = `class Main { public static void main(String[] a) ${main} }\n`;
  // The room takes only plain names for a file. Any other class shares its file with the small Main, which stands below it.
  if (!/^\w{1,58}$/.test(name)) {
    const last = `\tat Main.main(Main.java:${text.split('\n').length + 1})`;
    return { files: { 'Main.java': `${text}\n${small}` }, said: (words) => words.split('\n').filter((l) => l !== last).join('\n') };
  }
  const own = new RegExp(`(?<![\\w$])(?:\\.[\\\\/])?${name}\\.java(?=:)`, 'g');
  return {
    files: { 'Main.java': small, [`${name}.java`]: text },
    said: (words) => words.split('\n').filter((l) => !/^\s+at Main\.main\(Main\.java:1\)$/.test(l)).map((l) => (/^\s+at java\./.test(l) ? l : l.replace(own, 'Main.java'))).join('\n'),
  };
}
