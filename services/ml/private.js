// Every question to data/ml/private.db: the numbers themselves. Each goes by the id of a line in
// sid.db, and whoever asks has found that line there, with its owner, just before (store.js).

const TABLES = ['rows', 'inputs', 'events', 'results', 'keeps', 'states'];

export const PRIVATE = {
  rows: 'SELECT head, recipe, body FROM rows WHERE id = @id',
  rowsHead: 'SELECT head, recipe FROM rows WHERE id = @id',
  addRows: 'INSERT INTO rows (id, head, recipe, body) VALUES (@id, @head, @recipe, @body)',
  setRecipe: 'UPDATE rows SET recipe = @recipe WHERE id = @id',

  // What a run was given: own numbers inside the order, or what is known of a file.
  input: 'SELECT head, body FROM inputs WHERE id = @id',
  addInput: 'INSERT INTO inputs (id, head, body) VALUES (@id, @head, @body)',

  addEvent: 'INSERT INTO events (id, seq, at, type, body) VALUES (@id, @seq, @at, @type, @body)',
  events: 'SELECT seq, at, type, body FROM events WHERE id = @id AND seq > @after ORDER BY seq LIMIT @limit',
  eventsSize: 'SELECT COALESCE(MAX(seq), 0) AS seq, COALESCE(SUM(octet_length(body)), 0) AS bytes FROM events WHERE id = @id',
  dropProgress: "DELETE FROM events WHERE id = @id AND type = 'run.progress'",

  result: 'SELECT result, curves, note FROM results WHERE id = @id',
  setResult: 'INSERT INTO results (id, result, curves, note) VALUES (@id, @result, @curves, @note) ON CONFLICT (id) DO UPDATE SET result = @result, curves = @curves, note = @note',

  keep: 'SELECT pass, part, body FROM keeps WHERE id = @id',
  setKeep: 'INSERT INTO keeps (id, pass, part, body) VALUES (@id, @pass, @part, @body) ON CONFLICT (id) DO UPDATE SET pass = @pass, part = @part, body = @body',

  state: 'SELECT body FROM states WHERE id = @id',
  addState: 'INSERT INTO states (id, body) VALUES (@id, @body)',

  size: `SELECT ${TABLES.map((t) => (t === 'results' ? 'COALESCE((SELECT octet_length(result) + octet_length(curves) FROM results WHERE id = @id), 0)'
    : t === 'events' ? 'COALESCE((SELECT SUM(octet_length(body)) FROM events WHERE id = @id), 0)'
      : `COALESCE((SELECT octet_length(body) FROM ${t} WHERE id = @id), 0)`)).join(' + ')} AS bytes`,
  // Which of these ids have their numbers?
  knownRows: 'SELECT id FROM rows WHERE id IN (SELECT value FROM json_each(@ids))',
  knownStates: 'SELECT id FROM states WHERE id IN (SELECT value FROM json_each(@ids))',
  ...Object.fromEntries(TABLES.map((t) => [`drop_${t}`, `DELETE FROM ${t} WHERE id = @id`])),
  ...Object.fromEntries(TABLES.map((t) => [`next_${t}`, `SELECT DISTINCT id FROM ${t} WHERE id > @after ORDER BY id LIMIT 200`])),
};
export { TABLES };
