// Everything that changes the tables of this section. It runs in the writing thread (write.js), each deed inside a
// transaction. Every number that anybody sees is changed in the same step as what it counts.
//
//   const does = deeds(q)          q: the questions of sql.js, ready to be asked
//   does.star({ who, ip, … })      gives the answer, or throws AlgoError and nothing has happened
//
// who: { owner, born }. owner is 'a:<number>' or 'k:<hash>', as in services/ml/who.js. born is when the account was made:
// after going back to an older copy of sid.db the same number can belong to somebody else.

import { BY, GROUPS, KINDS, LANGS, VERDICTS, bothLangs, withLang } from './words.js';
import { DAY, LIMITS, dayNo, kindOf } from './config.js';
import { AlgoError, notFound } from './errors.js';
import { pack, printOf } from './pack.js';
import { idOf } from './shown.js';

const SUBMIT = KINDS.indexOf('submit'), JUDGE = BY.indexOf('judge');
const SPARE = 1.2;
const NONE = { star: null, solved: null, lang: null, langs: 0, ms: null, tried: null, runs: 0, counted: 0 };

export function deeds(q) {
  const changed = new Set();                                  // questions whose numbers for everybody are others now
  let wiped = false;                                          // something was deleted that must not stay in the log

  // ── How much a day ──
  const used = (day, bucket) => q.used.get({ day, bucket })?.n ?? 0;
  const use = (day, bucket, n) => q.use.run({ day, bucket, n });
  const tomorrow = (now) => ({ retryAfterMs: DAY - (now % DAY) });
  const tooMuch = (message, now) => new AlgoError(429, 'RATE_DAY', `${message} It starts again at midnight UTC.`, tomorrow(now));

  // ── People ──
  /** The line of somebody, or undefined. */
  function known({ owner, born }) {
    const p = q.person.get(owner);
    if (!p || kindOf(owner) === 'guest' || p.born === born) return p;
    forgetPerson(p);                                          // somebody else had this number once
    return undefined;
  }
  function personOf(who, ip, now) {
    const day = dayNo(now), found = known(who);
    if (found) { if (found.seen < day) q.seen.run({ id: found.id, day }); return { ...found, seen: Math.max(found.seen, day) }; }
    const guest = kindOf(who.owner) === 'guest';
    if (guest && ip) {
      if (used(day, `new:${ip}`) >= LIMITS.ipGuestsPerDay) throw tooMuch('Very many new visitors came from your connection today.', now);
      use(day, `new:${ip}`, 1);
    }
    q.addPerson.run({ who: who.owner, born: guest ? null : who.born, guest: guest ? 1 : 0, day });
    add({ people: 1, guests: guest ? 1 : 0 });
    q.addCount.run({ day, part: 'new', name: guest ? 'guest' : 'account', n: 1 });
    return q.person.get(who.owner);
  }
  const add = (more) => q.addTotals.run({ people: 0, guests: 0, marks: 0, runs: 0, texts: 0, bytes: 0, ...more });
  const keepPerson = (p) => q.setPerson.run(p);

  // ── Marks, and the numbers that come from them ──
  const worth = (m) => ({ stars: m?.star ? 1 : 0, solved: m?.solved && m.counted ? 1 : 0, done: m?.solved && m.tried ? 1 : 0, tried: m?.tried ? 1 : 0 });
  function setMark(person, question, was, now) {
    const is = now && (now.star || now.solved || now.tried) ? now : null;
    if (is) q.putMark.run({ person, question, ...is }); else if (was) q.dropMark.run({ person, question });
    if (!is !== !was) add({ marks: is ? 1 : -1 });
    const a = worth(was), b = worth(is), by = Object.fromEntries(Object.keys(a).map((k) => [k, b[k] - a[k]]));
    if (Object.values(by).some(Boolean)) { q.count.run({ question, runs: 0, accepted: 0, ...by }); if (by.stars || by.solved) changed.add(question); }
    // By day a star stands on the day it was given, and goes from there when it is taken back.
    for (const [one, when] of [['stars', (m) => dayNo(m.star)], ['solved', (m) => m.counted]]) {
      const old = a[one] && when(was), day = b[one] && when(is);
      if (old === day) continue;
      if (a[one]) q.takeDay.run({ day: old, question, stars: 0, solved: 0, [one]: 1 });
      if (b[one]) q.addDay.run({ day, question, runs: 0, accepted: 0, stars: 0, solved: 0, [one]: 1 });
    }
  }
  const markOf = (person, question) => q.mark.get({ person, question });

  // ── Texts ──
  function keepText(p, text, ip, day) {
    if (!text) return null;
    const print = printOf(text), old = q.text.get({ person: p.id, print });
    if (old) return old.id;
    const body = pack(text);
    if (ip) { if (used(day, `bytes:${ip}`) + body.length > LIMITS.ipBytesPerDay) return null; use(day, `bytes:${ip}`, body.length); }
    const { lastInsertRowid } = q.addText.run({ person: p.id, print, body });
    p.texts += 1; p.bytes += body.length;
    add({ texts: 1, bytes: body.length });
    return Number(lastInsertRowid);
  }
  /** Takes the texts away that no run of this person needs any more. `rows`: all of their runs. */
  function dropLoose(p, rows, sizes = q.texts.all({ person: p.id })) {
    const needed = new Set(rows.flatMap((r) => [r.code, r.error])), loose = sizes.filter((t) => !needed.has(t.id));
    for (const { id, bytes } of loose) { q.dropText.run(id); p.texts -= 1; p.bytes -= bytes; }
    if (loose.length) { wiped = true; add({ texts: -loose.length, bytes: -loose.reduce((n, t) => n + t.bytes, 0) }); }
  }
  /**
   * Nobody keeps more than LIMITS says for long. The oldest runs go, and the oldest texts before them. It begins a fifth
   * above the limit, so that it isn't work with every run.
   */
  function trim(p) {
    const kind = p.guest ? 'guest' : 'account', most = { runs: LIMITS.runs[kind], texts: LIMITS.texts[kind], bytes: LIMITS.bytes[kind] };
    if (p.runs <= most.runs * SPARE && p.texts <= most.texts * SPARE && p.bytes <= most.bytes) return;
    let rows = q.refs.all({ person: p.id });
    for (const { at } of rows.slice(most.runs)) { q.dropRun.run({ person: p.id, at }); q.dropNewest.run({ person: p.id, at }); p.runs -= 1; add({ runs: -1 }); wiped = true; }
    rows = rows.slice(0, most.runs);
    const sizes = q.texts.all({ person: p.id }), size = new Map(sizes.map((t) => [t.id, t.bytes])), kept = new Set();
    let bytes = 0, full = false;
    const fits = (id) => {
      if (id === null || kept.has(id)) return id;
      if (full || kept.size >= most.texts || bytes + size.get(id) > most.bytes * 0.9) { full = true; return null; }
      kept.add(id); bytes += size.get(id);
      return id;
    };
    for (const row of rows) {                                 // the newest first
      const code = fits(row.code), error = fits(row.error);
      if (code !== row.code || error !== row.error) { q.loseTexts.run({ person: p.id, at: row.at, code, error }); Object.assign(row, { code, error }); }
    }
    dropLoose(p, rows, sizes);
  }
  const freeAt = (person, at) => { let free = at; while (q.hasRun.get({ person, at: free })) free += 1; return free; };

  // ── What goes ──
  function forgetHistory(p) {
    if (p.runs) { q.dropRuns.run({ person: p.id }); q.dropNewestOf.run({ person: p.id }); }
    if (p.texts) q.dropTexts.run({ person: p.id });
    add({ runs: -p.runs, texts: -p.texts, bytes: -p.bytes });
    if (p.runs || p.texts) wiped = true;
    Object.assign(p, { runs: 0, texts: 0, bytes: 0 });
  }
  /** The codes and errors go, the runs stay. */
  function forgetTexts(p) {
    q.loseAllTexts.run({ person: p.id }); q.dropTexts.run({ person: p.id });
    add({ texts: -p.texts, bytes: -p.bytes });
    Object.assign(p, { texts: 0, bytes: 0 });
    wiped = true;
  }
  function forgetPerson(p) {
    forgetHistory(p);
    for (const { question, ...mark } of q.marks.all({ person: p.id })) setMark(p.id, question, mark, null);
    q.dropPerson.run(p.id);
    add({ people: -1, guests: -p.guest });
    wiped = true;
  }

  // ── The deeds ──
  return {
    star({ who, ip, question, on, now }) {
      const say = () => ({ starred: on, count: q.counted.get(question).stars });
      if (!on) {
        const p = known(who), was = p && markOf(p.id, question);
        if (was?.star) {
          // Given and taken back on one day, it doesn't use up the place for somebody else behind this address.
          if (dayNo(was.star) === dayNo(now)) use(dayNo(now), `star:${question}:${ip}`, -1);
          setMark(p.id, question, was, { ...was, star: null });
        }
        return say();
      }
      const p = personOf(who, ip, now), was = markOf(p.id, question), day = dayNo(now);
      if (was?.star) return say();
      if (used(day, `star:${question}:${ip}`) >= LIMITS.ipSamePerDay) throw tooMuch('This question got many stars from your connection today.', now);
      if (used(day, `stars:${ip}`) >= LIMITS.ipStarsPerDay) throw tooMuch('Very many stars came from your connection today.', now);
      use(day, `star:${question}:${ip}`, 1); use(day, `stars:${ip}`, 1);
      setMark(p.id, question, was, { ...NONE, ...was, star: now });
      return say();
    },

    /** A run that is over. by: who found out. runId: of our own judge, so that the same one isn't written twice. slim: the disk is full, so no texts. */
    run({ who, ip, question, by, runId = null, run, slim = false, now }) {
      if (runId) { const old = q.judged.get(runId); if (old) return { id: idOf(old.at), solved: null }; }
      const p = personOf(who, ip, now), day = dayNo(now), judge = by === JUDGE, today = p.day === day ? p.today : 0;
      // What our own judge has run was counted there.
      if (!judge) {
        if (today >= LIMITS.runsPerDay[p.guest ? 'guest' : 'account'] || used(day, `runs:${ip}`) >= LIMITS.ipRunsPerDay) throw tooMuch('Very many runs were kept for you today. You can go on, but new ones are not written down.', now);
        if (used(day, 'runs') >= LIMITS.allRunsPerDay) throw tooMuch('Very many runs were kept today. You can go on, but new ones are not written down.', now);
      }
      if (ip) use(day, `runs:${ip}`, 1);
      use(day, 'runs', 1);

      const at = freeAt(p.id, now), { code, error, ...rest } = run, accepted = run.verdict === 0;
      q.addRun.run({ ...rest, person: p.id, at, question, by, code: slim ? null : keepText(p, code, ip, day), error: slim ? null : keepText(p, error, ip, day) });
      q.addNewest.run({ person: p.id, at });
      if (runId) q.addJudged.run({ run: runId, at, day });

      const was = markOf(p.id, question), mark = { ...NONE, ...was, tried: at, runs: (was?.runs ?? 0) + 1 };
      if (accepted && run.kind === SUBMIT) {
        Object.assign(mark, { solved: mark.solved ?? at, lang: run.lang, langs: withLang(mark.langs, run.lang), ms: run.ms });
        // In the number for everybody stands only what our own judge has seen, and of one address not more than a few.
        if (judge && !mark.counted && (!ip || used(day, `solved:${question}:${ip}`) < LIMITS.ipSamePerDay)) {
          mark.counted = day;
          if (ip) use(day, `solved:${question}:${ip}`, 1);
        }
      }
      setMark(p.id, question, was, mark);

      q.count.run({ question, stars: 0, solved: 0, tried: 0, done: 0, runs: 1, accepted: accepted ? 1 : 0 });
      q.addDay.run({ day, question, runs: 1, accepted: accepted ? 1 : 0, stars: 0, solved: 0 });
      for (const [part, name] of [['lang', LANGS[run.lang]], ['verdict', VERDICTS[run.verdict]], ['by', BY[by]], ['kind', KINDS[run.kind]], ...(today ? [] : [['people', p.guest ? 'guest' : 'account']])]) q.addCount.run({ day, part, name, n: 1 });
      add({ runs: 1 });
      Object.assign(p, { day, today: today + 1, runs: p.runs + 1 });
      trim(p);
      keepPerson(p);
      return { id: idOf(at), solved: !!mark.solved };
    },

    /** What somebody solved before there were these tables. Marks only, and not in the number for everybody. */
    brought({ who, ip, solved, now }) {
      if (!solved.length) return { brought: 0 };
      const p = personOf(who, ip, now);
      let n = 0;
      for (const { question, at } of solved) {
        const was = markOf(p.id, question);
        if (was?.solved && was.solved <= at) continue;
        setMark(p.id, question, was, { ...NONE, ...was, solved: at });
        n += 1;
      }
      return { brought: n };
    },

    /** Somebody logs in: what this browser did as a guest belongs to the account from now on. Starred in both is one star. */
    merge({ from, to, now }) {
      const g = known(from), moved = { stars: 0, runs: 0 };
      if (!g) return moved;
      const p = personOf(to, null, now), kept = g.runs;
      for (const { question, ...mark } of q.marks.all({ person: g.id })) {
        const mine = markOf(p.id, question), first = (a, b) => (a && b ? Math.min(a, b) : a || b || null);
        if (mark.star) moved.stars += 1;
        setMark(g.id, question, mark, null);
        setMark(p.id, question, mine, !mine ? mark : {
          star: first(mine.star, mark.star), solved: first(mine.solved, mark.solved), lang: mine.lang ?? mark.lang, langs: bothLangs(mine.langs, mark.langs), ms: mine.lang === null ? mark.ms : mine.ms,
          tried: Math.max(mine.tried ?? 0, mark.tried ?? 0) || null, runs: mine.runs + mark.runs, counted: first(mine.counted, mark.counted) ?? 0,
        });
      }
      // Two runs in the same millisecond: one of them moves on by one.
      for (const { at } of q.both.all({ person: g.id, to: p.id })) {
        let free = at; while (q.hasRun.get({ person: p.id, at: free }) || q.hasRun.get({ person: g.id, at: free })) free += 1;
        q.moveRun.run({ person: g.id, at, to: free });
      }
      if (kept) { q.moveRuns.run({ person: g.id, to: p.id }); q.moveTexts.run({ person: g.id, to: p.id }); q.moveNewest.run({ person: g.id, to: p.id }); }
      Object.assign(p, { runs: p.runs + g.runs, texts: p.texts + g.texts, bytes: p.bytes + g.bytes });
      const day = Math.max(p.day, g.day);
      Object.assign(p, { today: (p.day === day ? p.today : 0) + (g.day === day ? g.today : 0), day });
      q.dropPerson.run(g.id);
      add({ people: -1, guests: -1 });
      trim(p);
      keepPerson(p);
      return { ...moved, runs: kept };
    },

    seen({ who, now }) { const p = known(who); if (p && p.seen < dayNo(now)) q.seen.run({ id: p.id, day: dayNo(now) }); },

    dropRun({ who, at }) {
      const p = known(who), run = p && q.run.get({ person: p.id, at });
      if (!run) throw notFound();
      q.dropRun.run({ person: p.id, at }); q.dropNewest.run({ person: p.id, at });
      p.runs -= 1; add({ runs: -1 }); wiped = true;
      if (run.code !== null || run.error !== null) dropLoose(p, q.refs.all({ person: p.id }));
      keepPerson(p);
      const was = markOf(p.id, run.question);
      if (was) setMark(p.id, run.question, was, { ...was, runs: Math.max(0, was.runs - 1), tried: was.runs > 1 ? was.tried : null });
      return { deleted: true };
    },

    /** what: which of 'runs', 'solved' and 'stars', or all three: then the person goes too. */
    dropMine({ who, what, now }) {
      const p = known(who), gone = { runs: 0, solved: 0, stars: 0 }, [runs, solved, stars] = ['runs', 'solved', 'stars'].map((w) => what.includes(w));
      if (!p) return { deleted: gone };
      if (runs) { gone.runs = p.runs; forgetHistory(p); }
      for (const { question, ...mark } of q.marks.all({ person: p.id })) {
        if (solved && mark.solved) gone.solved += 1;
        if (stars && mark.star) gone.stars += 1;
        setMark(p.id, question, mark, { ...mark, ...(runs && { tried: null, runs: 0 }), ...(solved && { solved: null, lang: null, langs: 0, ms: null, counted: 0 }), ...(stars && { star: null }) });
      }
      wiped = true;
      // How many runs there were today stays, or emptying would begin the day anew.
      if (runs && solved && stars && p.day !== dayNo(now)) forgetPerson(p); else keepPerson(p);
      return { deleted: gone };
    },

    /** An account is gone, and everything of it goes too. */
    forget({ owner }) { const p = q.person.get(owner); if (p) forgetPerson(p); return { forgotten: !!p }; },

    // ── For write.js ──
    forgetPerson, forgetHistory, forgetTexts, keepPerson,
    /** What has changed since the last time this was asked: [{ id, stars, solved }], and whether the log has to go. */
    after() {
      const out = { changed: [...changed].map((id) => q.counted.get(id)), wiped };
      changed.clear(); wiped = false;
      return out;
    },
  };
}
