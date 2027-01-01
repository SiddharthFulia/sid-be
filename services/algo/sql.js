// Every question to the tables that is asked often. tests/algo/tables.test.mjs looks at the plan of each: none reads a
// whole table. What the owner asks is in look.js.

const MARK = 'star, solved, lang, langs, ms, tried, runs, counted';
export const RUN = 'at, question, kind, lang, version, verdict, by, passed, total, ms, memory, failed, failedIn, code, error';
const P = 'person = @person';

/** What the writing thread asks and does. */
export const WRITES = {
  person: 'SELECT * FROM algo_people WHERE who = ?',
  addPerson: 'INSERT INTO algo_people (who, born, guest, seen) VALUES (@who, @born, @guest, @day)',
  seen: 'UPDATE algo_people SET seen = @day WHERE id = @id',
  setPerson: 'UPDATE algo_people SET seen = @seen, day = @day, today = @today, runs = @runs, texts = @texts, bytes = @bytes WHERE id = @id',
  dropPerson: 'DELETE FROM algo_people WHERE id = ?',
  oldHistory: 'SELECT * FROM algo_people INDEXED BY algo_people_history WHERE guest = 1 AND runs > 0 AND seen < ? ORDER BY seen LIMIT 20',
  // Who has a star or a solved question stays, so only those whose time ended in the last days are looked at.
  oldGuests: `SELECT * FROM algo_people p INDEXED BY algo_people_guests WHERE guest = 1 AND seen < @day AND seen >= @day - 14
    AND NOT EXISTS (SELECT 1 FROM algo_marks m WHERE m.person = p.id AND (m.star IS NOT NULL OR m.solved IS NOT NULL)) ORDER BY seen LIMIT 20`,
  oldTexts: 'SELECT * FROM algo_people INDEXED BY algo_people_texts WHERE texts > 0 AND guest = ? AND seen < ? ORDER BY seen LIMIT 20',

  addQuestion: 'INSERT INTO algo_questions (slug) VALUES (?) ON CONFLICT (slug) DO NOTHING',
  questions: 'SELECT id, slug, stars, solved FROM algo_questions',           // all of it: as many lines as there are questions
  count: 'UPDATE algo_questions SET stars = stars + @stars, solved = solved + @solved, tried = tried + @tried, done = done + @done, runs = runs + @runs, accepted = accepted + @accepted WHERE id = @question',
  counted: 'SELECT id, stars, solved FROM algo_questions WHERE id = ?',

  mark: `SELECT ${MARK} FROM algo_marks WHERE ${P} AND question = @question`,
  marks: `SELECT question, ${MARK} FROM algo_marks WHERE ${P}`,
  putMark: `INSERT INTO algo_marks (person, question, ${MARK}) VALUES (@person, @question, @star, @solved, @lang, @langs, @ms, @tried, @runs, @counted)
    ON CONFLICT (person, question) DO UPDATE SET star = @star, solved = @solved, lang = @lang, langs = @langs, ms = @ms, tried = @tried, runs = @runs, counted = @counted`,
  dropMark: `DELETE FROM algo_marks WHERE ${P} AND question = @question`,

  hasRun: `SELECT 1 FROM algo_runs WHERE ${P} AND at = @at`,
  addRun: `INSERT INTO algo_runs (person, ${RUN}) VALUES (@person, @at, @question, @kind, @lang, @version, @verdict, @by, @passed, @total, @ms, @memory, @failed, @failedIn, @code, @error)`,
  run: `SELECT ${RUN} FROM algo_runs WHERE ${P} AND at = @at`,
  // All of one person, at most LIMITS.runs and a few: they lie next to each other.
  refs: `SELECT at, question, code, error FROM algo_runs WHERE ${P} ORDER BY at DESC`,
  both: `SELECT at FROM algo_runs WHERE ${P} AND at IN (SELECT at FROM algo_runs WHERE person = @to)`,
  moveRun: `UPDATE algo_runs SET at = @to WHERE ${P} AND at = @at`,
  moveRuns: `UPDATE algo_runs SET person = @to WHERE ${P}`,
  loseTexts: `UPDATE algo_runs SET code = @code, error = @error WHERE ${P} AND at = @at`,
  loseAllTexts: `UPDATE algo_runs SET code = NULL, error = NULL WHERE ${P} AND (code IS NOT NULL OR error IS NOT NULL)`,
  dropRun: `DELETE FROM algo_runs WHERE ${P} AND at = @at`,
  dropRuns: `DELETE FROM algo_runs WHERE ${P}`,

  text: `SELECT id FROM algo_texts WHERE ${P} AND print = @print`,
  texts: `SELECT id, octet_length(body) AS bytes FROM algo_texts WHERE ${P}`,
  addText: 'INSERT INTO algo_texts (person, print, body) VALUES (@person, @print, @body)',
  moveTexts: `UPDATE algo_texts SET person = @to WHERE ${P}`,
  dropText: 'DELETE FROM algo_texts WHERE id = ?',
  dropTexts: `DELETE FROM algo_texts WHERE ${P}`,

  judged: 'SELECT at FROM algo_judged WHERE run = ?',
  addJudged: 'INSERT INTO algo_judged (run, at, day) VALUES (@run, @at, @day)',
  oldJudged: 'DELETE FROM algo_judged WHERE run IN (SELECT run FROM algo_judged WHERE day < ? LIMIT 1000)',

  addNewest: 'INSERT INTO algo_newest (person, at) VALUES (@person, @at)',
  oldNewest: 'DELETE FROM algo_newest WHERE id <= @id',
  moveNewest: `UPDATE algo_newest SET person = @to WHERE ${P}`,
  dropNewest: `DELETE FROM algo_newest WHERE ${P} AND at = @at`,
  dropNewestOf: `DELETE FROM algo_newest WHERE ${P}`,

  addDay: `INSERT INTO algo_days (day, question, runs, accepted, stars, solved) VALUES (@day, @question, @runs, @accepted, @stars, @solved)
    ON CONFLICT (day, question) DO UPDATE SET runs = runs + @runs, accepted = accepted + @accepted, stars = stars + @stars, solved = solved + @solved`,
  takeDay: 'UPDATE algo_days SET stars = MAX(0, stars - @stars), solved = MAX(0, solved - @solved) WHERE day = @day AND question = @question',
  addCount: 'INSERT INTO algo_counts (day, part, name, n) VALUES (@day, @part, @name, @n) ON CONFLICT (day, part, name) DO UPDATE SET n = n + @n',
  oldDays: 'DELETE FROM algo_days WHERE day < ?',
  oldCounts: 'DELETE FROM algo_counts WHERE day < ?',

  used: 'SELECT n FROM algo_used WHERE day = @day AND bucket = @bucket',
  use: 'INSERT INTO algo_used (bucket, day, n) VALUES (@bucket, @day, MAX(0, @n)) ON CONFLICT (day, bucket) DO UPDATE SET n = MAX(0, n + @n)',
  oldUsed: 'DELETE FROM algo_used WHERE day < ?',

  addTotals: 'UPDATE algo_totals SET people = people + @people, guests = guests + @guests, marks = marks + @marks, runs = runs + @runs, texts = texts + @texts, bytes = bytes + @bytes WHERE id = 1',
};

/** What the API reads for somebody, on its own connection that can only read. */
export const READS = {
  person: 'SELECT id, born, seen, guest, runs, texts FROM algo_people WHERE who = ?',
  questions: WRITES.questions,
  marks: WRITES.marks,
  run: WRITES.run,
  body: 'SELECT body FROM algo_texts WHERE id = ? AND person = ?',
  all: `SELECT ${RUN} FROM algo_runs WHERE ${P} ORDER BY at DESC`,
  days: `SELECT (at + CAST(@offset AS INTEGER)) / 86400000 AS day, COUNT(*) AS runs, SUM(verdict = 0) AS accepted FROM algo_runs WHERE ${P} AND at >= @from GROUP BY 1 ORDER BY 1`,
  accounts: "SELECT id, who, born FROM algo_people WHERE who > @after AND who < 'b' ORDER BY who LIMIT 200",
};
const FILTERS = { verdict: 'verdict', lang: 'lang', question: 'question' };
/** The questions to a list of runs with these filters: { page, count }. Every filter is a list of numbers as JSON. */
export const runsSql = (names) => {
  const where = [P, ...names.map((name) => `${FILTERS[name]} IN (SELECT value FROM json_each(@${name}))`)].join(' AND ');
  return { page: `SELECT ${RUN} FROM algo_runs WHERE ${where} AND at < @before ORDER BY at DESC LIMIT @limit`, count: `SELECT COUNT(*) FROM algo_runs WHERE ${where}` };
};
