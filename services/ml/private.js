// Every question to data/ml/private.db: names of columns, events, results, and where the large files are (large.js). Each
// goes by the id of a line in sid.db, and whoever asks has found that line there, with its owner, just before (store.js).

const TABLES = ['rows', 'inputs', 'events', 'results', 'keeps'];

export const PRIVATE = {
  rows: 'SELECT head, recipe FROM rows WHERE id = @id',
  addRows: 'INSERT INTO rows (id, head, recipe) VALUES (@id, @head, @recipe)',
  setRecipe: 'UPDATE rows SET recipe = @recipe WHERE id = @id',

  // What a run was given: a recipe, what is known of a file, or how many bytes of own numbers came inside the order.
  input: 'SELECT head, bytes FROM inputs WHERE id = @id',
  addInput: 'INSERT INTO inputs (id, head, bytes) VALUES (@id, @head, @bytes)',

  addEvent: 'INSERT INTO events (id, seq, at, type, body) VALUES (@id, @seq, @at, @type, @body)',
  events: 'SELECT seq, at, type, body FROM events WHERE id = @id AND seq > @after ORDER BY seq LIMIT @limit',
  eventsSize: 'SELECT COALESCE(MAX(seq), 0) AS seq, COALESCE(SUM(octet_length(body)), 0) AS bytes FROM events WHERE id = @id',
  // The result came after all: whoever reads the events must not take this one for the end.
  dropFailed: "DELETE FROM events WHERE id = @id AND type = 'run.failed'",
  // A few at a time, see dropEvents() in store.js.
  dropSome: 'DELETE FROM events WHERE id = @id AND seq IN (SELECT seq FROM events WHERE id = @id ORDER BY seq LIMIT @many)',
  dropProgress: "DELETE FROM events WHERE id = @id AND seq IN (SELECT seq FROM events WHERE id = @id AND seq <= @upTo AND type = 'run.progress' ORDER BY seq LIMIT @many)",

  result: 'SELECT result, curves, note FROM results WHERE id = @id',
  setResult: 'INSERT INTO results (id, result, curves, note) VALUES (@id, @result, @curves, @note) ON CONFLICT (id) DO UPDATE SET result = @result, curves = @curves, note = @note',

  keep: 'SELECT pass, part, file, bytes FROM keeps WHERE id = @id',
  setKeep: 'INSERT INTO keeps (id, pass, part, file, bytes) VALUES (@id, @pass, @part, @file, @bytes) ON CONFLICT (id) DO UPDATE SET pass = @pass, part = @part, file = @file, bytes = @bytes',

  size: `SELECT ${TABLES.map((t) => (t === 'results' ? 'COALESCE((SELECT octet_length(result) + octet_length(curves) FROM results WHERE id = @id), 0)'
    : t === 'events' ? 'COALESCE((SELECT SUM(octet_length(body)) FROM events WHERE id = @id), 0)'
      : t === 'rows' ? '0' : `COALESCE((SELECT bytes FROM ${t} WHERE id = @id), 0)`)).join(' + ')} AS bytes`,
  // Which of these ids have their numbers?
  knownRows: 'SELECT id FROM rows WHERE id IN (SELECT value FROM json_each(@ids))',
  knownInputs: 'SELECT id FROM inputs WHERE bytes > 0 AND id IN (SELECT value FROM json_each(@ids))',
  // The file of a pause is called <id>.<something new each time>.
  knownKeeps: "SELECT file AS id FROM keeps WHERE id IN (SELECT substr(value, 1, 22) FROM json_each(@ids))",
  ...Object.fromEntries(TABLES.map((t) => [`drop_${t}`, `DELETE FROM ${t} WHERE id = @id`])),
  ...Object.fromEntries(TABLES.map((t) => [`next_${t}`, `SELECT DISTINCT id FROM ${t} WHERE id > @after ORDER BY id LIMIT 200`])),
};
export { TABLES };
