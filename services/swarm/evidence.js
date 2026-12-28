// Keeps answers honest. Small models that come back from a thin search tend to
// fill the gaps with plausible numbers and invented links, whatever the prompt
// says. So what the run really read is kept here, and answers are checked
// against it in code.

import { checkUrl } from './safeFetch.js';

const RESEARCH_TOOLS = new Set(['web_search', 'open_page', 'weather', 'exchange_rate']);

export const newResearch = () => ({ tried: 0, found: 0, sources: new Map(), read: new Map(), text: [] });

/** Record a finished tool call. `log` counts one specialist, `ctx.research` the whole run. */
export function noteTool(name, args, out, log, ctx) {
  const r = ctx.research;
  // Anything a tool returned can back up a figure, and so can code that was run.
  r.text.push(out.evidence || out.text || '', JSON.stringify(args || {}));
  if (!RESEARCH_TOOLS.has(name)) return;
  log.tried += 1; r.tried += 1;
  if (!out.ok) return;
  log.found += 1; r.found += 1;
  for (const l of out.links || []) r.sources.set(l.url, l.title);
  for (const l of out.read || []) r.read.set(l.url, l.title);
}

// ── Figures ────────────────────────────────────────────────────

const SCALE = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9 };
const GAP = '[\\u202f\\u00a0 ]';
const FIGURE = new RegExp(
  `(?<![\\w.,/-])(\\d{4}[-\\u2010\\u2011]\\d{2}[-\\u2010\\u2011]\\d{2})(?![\\w])`                       // a full date
  + `|(?<![\\w.,/-])(v)?(\\d{1,3}(?:(?:,|${GAP})\\d{3})+(?!\\d)(?:\\.\\d+)?|\\d+(?:\\.\\d+)*)`                  // a number or a version
  + `(?:${GAP}?(k|m|b|bn|thousand|million|billion)\\b)?(${GAP}?%)?`
  + `(?=(${GAP}?(?:ms|µs|s|x|×|fps|rps|req|[kmgt]b|kg|km|m|°|€|£|ops)(?![a-z]))?)`, 'giu');
const SKIP = /(```[\s\S]*?(?:```|$)|`[^`\n]*`|https?:\/\/[^\s)>\]]+)/;          // code and links

function readFigure(m) {
  const [shown, date, v, number, scale, percent, unit] = m;
  if (date) return { shown, date: date.replace(/[\u2010\u2011]/g, '-') };
  const digits = number.replace(/[,\u202f\u00a0 ]/g, '');
  const version = !!v || digits.split('.').length > 2;
  return { shown, digits, version, percent: !!percent, scaled: !!scale, unit: !!unit, value: version ? NaN : Number(digits) * (SCALE[scale?.toLowerCase()] || 1) };
}

// Counts, steps, years and things like "Deno 2.8" are not worth policing.
function isClaim(f) {
  if (f.date || f.version) return true;
  if (f.percent) return ![0, 50, 100].includes(f.value);
  if (f.scaled) return true;
  if (/^(19|20)\d\d$/.test(f.digits)) return false;
  if (f.digits.includes('.')) return f.unit || !/^\d{1,2}\.\d{1,2}$/.test(f.digits);
  return f.value >= 100;
}

const near = (a, b) => Math.abs(a - b) <= Math.abs(b) * 0.02;

// Every figure the run has read. A text is only gone through once, and values
// are kept in order, so a page full of numbers costs nothing extra per check.
function knownFigures(ctx) {
  const r = ctx.research;
  r.known ??= { upTo: 0, dates: new Set(), digits: new Set(), values: new Set(), sorted: [] };
  const known = r.known;
  if (known.upTo === r.text.length) return known;
  for (; known.upTo < r.text.length; known.upTo++) {
    for (const m of String(r.text[known.upTo]).matchAll(FIGURE)) {
      const f = readFigure(m);
      if (f.date) { known.dates.add(f.date); continue; }
      known.digits.add(f.digits);
      if (!f.version) known.values.add(f.value);
    }
  }
  known.sorted = Float64Array.from(known.values).sort();
  return known;
}

function hasNear(sorted, value) {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] < value / 1.02) lo = mid + 1; else hi = mid; }
  return lo < sorted.length && near(value, sorted[lo]);
}

/**
 * Replace every figure that appears nowhere in what the run read, using
 * `replace(shown)`. Rounding is fine, and so is simple arithmetic on figures
 * in the same text that do check out (a gap, a ratio, a percentage).
 */
export function redactFigures(text, ctx, replace) {
  const known = knownFigures(ctx);
  const parts = text.split(SKIP);
  const direct = (f) => (f.date ? known.dates.has(f.date) : known.digits.has(f.digits) || (!f.version && hasNear(known.sorted, f.value)));
  const confirmed = parts.flatMap((p, i) => (i % 2 ? [] : [...p.matchAll(FIGURE)].map(readFigure))).filter((f) => !f.date && !f.version && f.value && direct(f)).map((f) => f.value).slice(0, 40);
  const derived = (f) => !f.date && !f.version && confirmed.some((a) => confirmed.some((b) => a !== b && (
    f.percent ? near(f.value, (a / b) * 100) || near(f.value, Math.abs(a - b) / b * 100) : near(f.value, a + b) || near(f.value, Math.abs(a - b)) || near(f.value, a / b))));
  const removed = [];
  const out = parts.map((p, i) => (i % 2 ? p : p.replace(FIGURE, (...m) => {
    const f = readFigure(m);
    if (!isClaim(f) || direct(f) || derived(f)) return m[0];
    removed.push(f.shown.trim());
    return replace(f.shown);
  }))).join('');
  return { text: out, removed: [...new Set(removed)] };
}

// ── Notes for the models ───────────────────────────────────────

/** Added to a specialist's report, so neither the lead nor the reader mistakes a guess for a finding. */
export function annotate(output, log, ctx) {
  if (!log.tried) return { ok: true, output };
  if (!log.found) return { ok: false, output: `No sources found, so none of this is confirmed.\n\n${output}` };
  const { text, removed } = redactFigures(output, ctx, () => '[not in any source]');
  return { ok: true, output: removed.length ? `${text}\n\n(${removed.length === 1 ? 'One figure was' : `${removed.length} figures were`} removed: not found in anything that was read.)` : text };
}

export function evidenceNote(ctx) {
  const { tried, found, sources, read } = ctx.research;
  if (!tried) return '';
  if (!found) {
    return '\n\n[CHECK: every search failed, so there are NO sources. Tell the person first that you could not look this up. Then give only general knowledge you are sure of, with no benchmark figures, dates, versions, quotes or links, and do not call anything verified.]';
  }
  const list = [...(read.size ? read : sources)].slice(0, 12).map(([url, title]) => `- ${title}: ${url}`).join('\n');
  return `\n\n[CHECK: ${read.size ? 'the pages that were really read. Take facts only from these, and' : 'search results; none was opened, so the titles prove nothing.'} link only to these, copied exactly. Where a result says "[not in any source]" there is no figure: do not fill it in or build a conclusion on it. Say what could not be confirmed.\n${list || '(live data only, no links)'}]`;
}

// ── Links ──────────────────────────────────────────────────────

export const normalUrl = (u) => {
  const x = checkUrl(u);
  x.hash = '';
  return x.href.replace(/\/$/, '').replace(/%28/g, '(').replace(/%29/g, ')');
};
const tryNormal = (u) => { try { return normalUrl(u); } catch { return null; } };

const URL_TEXT = /https?:\/\/(?:[^\s<>()\]|]|\([^\s<>()]*\))+/gi;
const END_MARKS = /[.,;:!?*_"'’”]+$/;
export const urlsIn = (text) => (String(text).match(URL_TEXT) || []).map((u) => u.replace(END_MARKS, ''));

// Reference sites whose operators have no interest in our visitors. An answer
// from general knowledge may link to them; every other link has to come from the
// person or from something the run read.
const REFERENCE = /(^|\.)(wikipedia\.org|github\.com|gitlab\.com|mozilla\.org|w3\.org|whatwg\.org|ietf\.org|rfc-editor\.org|python\.org|pypi\.org|nodejs\.org|npmjs\.com|react\.dev|vuejs\.org|angular\.dev|svelte\.dev|nextjs\.org|vite\.dev|vitejs\.dev|tailwindcss\.com|typescriptlang\.org|rust-lang\.org|docs\.rs|crates\.io|go\.dev|kernel\.org|gnu\.org|sqlite\.org|postgresql\.org|redis\.io|kubernetes\.io|stackoverflow\.com|arxiv\.org|nasa\.gov|who\.int|europa\.eu|openstreetmap\.org|learn\.microsoft\.com|developer\.apple\.com|developer\.android\.com|developers\.cloudflare\.com|docs\.aws\.amazon\.com)$/;

// "https://example.com": the bare front page of a site carries no message. A
// subdomain could, so only www is let through.
const isFrontPage = (u) => u.pathname === '/' && !u.search && !u.hash && u.hostname.replace(/^www\./, '').split('.').length === 2;

const LINK = /!?\[([^\]\n]{0,300})\]\(\s*<?((?:[^\s<>()]|\([^\s<>()]*\))*)>?[^)\n]{0,300}\)|(https?:\/\/(?:[^\s<>()\]|]|\([^\s<>()]*\))+)/gi;
const CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]*`)/;
// Spellings that only turn into an address once the page is drawn.
const plainAddress = (s) => s
  .replace(/&#x([0-9a-f]{1,6});|&#(\d{1,7});/gi, (m, h, d) => { try { return String.fromCodePoint(h ? parseInt(h, 16) : Number(d)); } catch { return m; } })
  .replace(/&(colon|sol|period);/gi, (_, n) => ({ colon: ':', sol: '/', period: '.' })[n.toLowerCase()])
  .replace(/\\([:/.])/g, '$1');

/**
 * Takes out links that could carry private notes away, or that were made up:
 * the label stays, the address goes. A page an agent read may have asked for
 * exactly such a link. Pictures become links, because a picture loads without a
 * click. `original` is text that was there before and may stay as it is.
 */
export function cleanLinks(text, ctx, { original = '', mark = false } = {}) {
  const { tried, read: opened } = ctx.research;
  const known = new Set([...ctx.knownUrls, ...ctx.research.sources.keys()].map(tryNormal));
  const read = new Set([...opened.keys()].map(tryNormal));
  let removed = 0;

  const approve = (raw) => {
    let u;
    try { u = checkUrl(raw); } catch { return null; }
    if (isFrontPage(u)) return { url: raw };
    const id = normalUrl(raw);
    if (known.has(id)) {
      const url = u.hash && !ctx.givenUrls?.has(raw) ? raw.slice(0, raw.indexOf('#')) : raw;
      return { url, note: mark && read.size && u.pathname !== '/' && !read.has(id) && !ctx.givenUrls?.has(id) ? ' (not opened)' : '' };
    }
    return !tried && !u.search && REFERENCE.test(u.hostname) ? { url: raw } : null;
  };

  const clean = (part) => plainAddress(part).replace(LINK, (whole, label, target, bare) => {
    if (original && original.includes(whole)) return whole;
    if (bare) {
      const url = bare.replace(END_MARKS, '').replace(/[\u2010-\u2012]/g, '-');
      const ok = approve(url);
      if (!ok) removed += 1;
      return (ok ? ok.url + (ok.note || '') : '(link not confirmed)') + bare.slice(bare.replace(END_MARKS, '').length);
    }
    if (/^#[\w-]*$|^mailto:[^\s?]+$/i.test(target)) return whole.replace(/^!/, '');
    const ok = approve(target.replace(/[\u2010-\u2012]/g, '-'));
    if (ok) return `[${label || ok.url}](${ok.url})${ok.note || ''}`;
    removed += 1;
    return label && !/https?:/i.test(label) ? label : '(link not confirmed)';
  });
  return { text: String(text).split(CODE).map((p, i) => (i % 2 ? p : clean(p))).join(''), removed };
}

// ── The finished answer ────────────────────────────────────────

const COULD_NOT_CHECK = '*I couldn’t reach any sources for this, so treat it as general knowledge rather than checked facts.*';

/**
 * Last step before an answer is saved. Links are checked in every answer. After
 * research, a figure found in no source is replaced, a page that came up but was
 * never opened is marked, and an answer without any source says so.
 */
export function checkAnswer(raw, ctx) {
  const { tried, found } = ctx.research;
  const text = raw.replace(/【[^】\n]{0,80}】/g, '');           // citation marks some models leave behind
  const { text: linked, removed } = cleanLinks(text, ctx, { mark: tried > 0 });
  const notes = [];
  let out = linked;
  if (tried) {
    const checked = redactFigures(linked, ctx, () => '(unconfirmed)');
    out = found ? checked.text : `${COULD_NOT_CHECK}\n\n${checked.text}`;
    // The pages behind an answer are always shown, also when the model forgot to.
    const pages = [...ctx.research.read].slice(0, 3);
    if (pages.length && !/https?:\/\//.test(out)) out += `\n\nSources: ${pages.map(([url, title]) => `[${String(title || url).replace(/[[\]\n]/g, ' ').trim().slice(0, 90)}](${url})`).join(', ')}`;
    const n = checked.removed.length;
    if (n) notes.push(`${n === 1 ? 'One figure was' : `${n} figures were`} marked unconfirmed because no source contained ${n === 1 ? 'it' : 'them'}.`);
  }
  if (removed) notes.push(`${removed === 1 ? 'One link was' : `${removed} links were`} removed because ${removed === 1 ? 'it' : 'they'} came from no source.`);
  return notes.length ? `${out}\n\n*${notes.join(' ')}*` : out;
}
