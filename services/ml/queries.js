// Every question of this section to data/sid.db. Those a visitor can cause have the owner in
// their WHERE, each of them: that is what keeps one person's work from another. The others
// belong to the server itself, and nothing a visitor sends reaches them as a number of a row
// that wasn't found by one of the first kind before. tests/ml/queries.test.mjs holds both against
// that, and against the indexes: none may walk through a table that grows.

const PAGE = '(createdAt, id) < (@at, @before) ORDER BY createdAt DESC, id DESC LIMIT @limit';
const ACTIVE = "status IN ('queued', 'feeding', 'running')";        // as in the indexes of schema.js
const PAUSED = "status = 'paused'";

/** For whoever asks. */
export const OF_VISITORS = {
  dataset: 'SELECT * FROM ml_datasets WHERE id = @id AND owner = @owner',
  datasets: `SELECT * FROM ml_datasets WHERE owner = @owner AND ${PAGE}`,
  run: 'SELECT * FROM ml_runs WHERE id = @id AND owner = @owner',
  sameRequest: 'SELECT * FROM ml_runs WHERE owner = @owner AND request = @request',
  runs: `SELECT * FROM ml_runs WHERE owner = @owner AND (@status IS NULL OR status = @status) AND ${PAGE}`,
  runsOfModel: `SELECT * FROM ml_runs WHERE owner = @owner AND model = @model AND (@status IS NULL OR status = @status) AND ${PAGE}`,
  // The data set is asked for first, with its owner. Its runs are all of the same person.
  runsOfDataset: `SELECT * FROM ml_runs WHERE datasetId = @dataset AND owner = @owner AND (@model IS NULL OR model = @model) AND (@status IS NULL OR status = @status) AND ${PAGE}`,
  countOfDataset: 'SELECT COUNT(*) AS runs, COUNT(m.id) AS models FROM ml_runs r LEFT JOIN ml_models m ON m.runId = r.id WHERE r.datasetId = @dataset AND r.owner = @owner',
  countActive: `SELECT COUNT(*) FROM ml_runs WHERE owner = @owner AND ${ACTIVE}`,
  countPaused: `SELECT COUNT(*) FROM ml_runs WHERE owner = @owner AND ${PAUSED}`,
  activeOf: `SELECT * FROM ml_runs WHERE owner = @owner AND ${ACTIVE}`,
  pausedOf: `SELECT * FROM ml_runs WHERE owner = @owner AND ${PAUSED}`,
  idsOfDataset: 'SELECT id FROM ml_runs WHERE datasetId = @dataset AND owner = @owner',
  model: 'SELECT m.*, r.way, r.params, r.scores, r.kind, r.setId, r.datasetId, r.rows, r.columns, r.classes, r.fromRows FROM ml_models m JOIN ml_runs r ON r.id = m.runId WHERE m.id = @id AND m.owner = @owner',
  modelOfRun: 'SELECT m.*, r.way, r.params, r.scores, r.kind, r.setId, r.datasetId, r.rows, r.columns, r.classes, r.fromRows FROM ml_runs r JOIN ml_models m ON m.runId = r.id WHERE r.id = @id AND r.owner = @owner',
  models: `SELECT m.*, r.way, r.params, r.scores, r.kind, r.setId, r.datasetId, r.rows, r.columns, r.classes, r.fromRows FROM ml_models m JOIN ml_runs r ON r.id = m.runId
    WHERE m.owner = @owner AND (m.createdAt, m.id) < (@at, @before) ORDER BY m.createdAt DESC, m.id DESC LIMIT @limit`,
  modelsOfModel: `SELECT m.*, r.way, r.params, r.scores, r.kind, r.setId, r.datasetId, r.rows, r.columns, r.classes, r.fromRows FROM ml_models m JOIN ml_runs r ON r.id = m.runId
    WHERE m.owner = @owner AND m.model = @model AND (m.createdAt, m.id) < (@at, @before) ORDER BY m.createdAt DESC, m.id DESC LIMIT @limit`,
  room: 'SELECT * FROM ml_room WHERE owner = @owner',

  addDataset: `INSERT INTO ml_datasets (id, owner, name, source, rows, columns, bytes, createdAt, updatedAt, endsAt)
    VALUES (@id, @owner, @name, @source, @rows, @columns, @bytes, @at, @at, @endsAt)`,
  setDataset: 'UPDATE ml_datasets SET name = @name, bytes = @bytes, updatedAt = @at, endsAt = @endsAt WHERE id = @id AND owner = @owner',
  useDataset: 'UPDATE ml_datasets SET endsAt = @endsAt WHERE id = @id AND owner = @owner',
  dropDataset: 'DELETE FROM ml_datasets WHERE id = @id AND owner = @owner',
  addRun: `INSERT INTO ml_runs (id, owner, ipHash, request, name, model, way, params, seed, lane, auto, look, kind, setId, options, datasetId, rows, columns, classes, fromRows, print, passes, parts, status, queuedAt, ops, bytes, createdAt, endsAt)
    VALUES (@id, @owner, @ipHash, @request, @name, @model, @way, @params, @seed, @lane, @auto, @look, @kind, @setId, @options, @datasetId, @rows, @columns, @classes, @fromRows, @print, @passes, @parts, 'queued', @at, @ops, @bytes, @at, @endsAt)`,
  nameRun: 'UPDATE ml_runs SET name = @name WHERE id = @id AND owner = @owner',
  useRun: 'UPDATE ml_runs SET endsAt = @endsAt WHERE id = @id AND owner = @owner',
  dropRun: 'DELETE FROM ml_runs WHERE id = @id AND owner = @owner',
  nameModel: 'UPDATE ml_models SET name = @name WHERE id = @id AND owner = @owner',
  dropModel: 'DELETE FROM ml_models WHERE id = @id AND owner = @owner',

  // Everything of a visitor, a few at a time (mine.js).
  someRunsOf: 'SELECT id FROM ml_runs WHERE owner = @owner AND createdAt <= @at ORDER BY createdAt, id LIMIT 20',
  someDatasetsOf: 'SELECT id FROM ml_datasets WHERE owner = @owner AND createdAt <= @at ORDER BY createdAt, id LIMIT 20',

  // From the key of a browser to an account, and everything of an account.
  giveDatasets: 'UPDATE ml_datasets SET owner = @to, endsAt = max(endsAt, @endsAt) WHERE owner = @owner',
  giveRuns: 'UPDATE ml_runs SET owner = @to, request = NULL, endsAt = max(endsAt, @endsAt) WHERE owner = @owner',
  giveModels: 'UPDATE ml_models SET owner = @to WHERE owner = @owner',
  dropRunsOf: 'DELETE FROM ml_runs WHERE owner = @owner',
  dropDatasetsOf: 'DELETE FROM ml_datasets WHERE owner = @owner',
};

/** For the line, the worker, the sweep and the owner's page. */
export const OF_SERVER = {
  runById: 'SELECT * FROM ml_runs WHERE id = @id',
  waiting: `SELECT * FROM ml_runs WHERE lane = @lane AND ${ACTIVE} AND status <> 'running' ORDER BY queuedAt, id`,
  working: `SELECT * FROM ml_runs WHERE lane = @lane AND ${ACTIVE} AND status = 'running' ORDER BY queuedAt, id`,
  countWaiting: `SELECT COUNT(*) FROM ml_runs WHERE lane = @lane AND ${ACTIVE} AND status <> 'running'`,
  // The numbers that came with the orders of those who wait or work.
  waitingBytes: `SELECT COALESCE(SUM(bytes), 0) FROM ml_runs WHERE lane IN ('server', 'gpu') AND ${ACTIVE} AND kind = 'own'`,
  activeFrom: `SELECT COUNT(*) FROM ml_runs WHERE ipHash = @ipHash AND ${ACTIVE}`,
  setStatus: 'UPDATE ml_runs SET status = @status WHERE id = @id AND status = @from',
  start: `UPDATE ml_runs SET status = 'running', starts = max(starts, attempt) + 1, attempt = attempt + 1, startedAt = coalesce(startedAt, @at), workerId = @workerId WHERE id = @id`,
  progress: `UPDATE ml_runs SET phase = @phase, step = @step, steps = @steps, ms = @ms, memory = max(memory, @memory), temperature = max(coalesce(temperature, @temperature), @temperature) WHERE id = @id`,
  kept: 'UPDATE ml_runs SET pass = @pass, part = @part, bytes = @bytes WHERE id = @id',
  // The PC was away for too long, but may still come with the result of this very start (card.js, awaited()).
  awaits: "UPDATE ml_runs SET workerId = @workerId WHERE id = @id AND (status = 'queued' OR code IN ('GPU_LOST', 'WAITED'))",
  // Back into the line: what it has is kept. late and attempt are counted by whoever asks for it.
  again: `UPDATE ml_runs SET status = 'queued', queuedAt = @at, late = @late, attempt = @attempt, pauses = pauses + @pauses, workerId = NULL, why = NULL, until = NULL WHERE id = @id`,
  // queuedAt: who was only away when it was their turn keeps their place, see resume() in runs.js.
  pause: `UPDATE ml_runs SET status = 'paused', why = @why, until = @until, queuedAt = @at, late = 0, pauses = pauses + 1, workerId = NULL WHERE id = @id`,
  move: `UPDATE ml_runs SET lane = @lane, auto = @auto, moves = @moves, status = 'queued', queuedAt = @at, late = 0, attempt = 0, pass = 0, part = 0, passes = @passes, ops = @ops, bytes = @bytes, look = @look, startedAt = NULL, phase = NULL, step = 0, steps = 0, ms = 0, memory = 0, temperature = NULL, why = NULL, until = NULL WHERE id = @id`,
  stopping: "UPDATE ml_runs SET why = 'stop' WHERE id = @id AND status = 'running'",
  finish: `UPDATE ml_runs SET status = @status, code = @code, scores = @scores, step = @step, ms = @ms, memory = max(memory, @memory), temperature = max(coalesce(temperature, @temperature), coalesce(@temperature, temperature)), bytes = @bytes, finishedAt = @at, endsAt = @endsAt, ipHash = NULL, workerId = NULL, why = @early, until = NULL WHERE id = @id`,
  setBytes: 'UPDATE ml_runs SET bytes = @bytes WHERE id = @id',
  addModel: 'INSERT INTO ml_models (id, runId, owner, name, model, bytes, createdAt) SELECT @id, r.id, r.owner, r.name, r.model, @bytes, @at FROM ml_runs r WHERE r.id = @runId ON CONFLICT (runId) DO NOTHING',

  addGone: 'INSERT INTO ml_gone (id, due) VALUES (@id, @due) ON CONFLICT (id) DO UPDATE SET due = @due',
  gone: 'SELECT id FROM ml_gone WHERE due <= @now ORDER BY due LIMIT 50',
  forgetGone: 'DELETE FROM ml_gone WHERE id = @id',
  isGone: 'SELECT 1 FROM ml_gone WHERE id = @id',

  endedDatasets: 'SELECT id, owner FROM ml_datasets WHERE endsAt < @now ORDER BY endsAt LIMIT 50',
  // Not one that is at work right now: its turn comes with the next sweep.
  endedRuns: `SELECT id, owner FROM ml_runs WHERE endsAt < @now AND status NOT IN ('queued', 'feeding', 'running') ORDER BY endsAt LIMIT 200`,
  leftRuns: `SELECT * FROM ml_runs WHERE ${PAUSED} AND until < @now ORDER BY until LIMIT 50`,
  // For pace.js, after a start: the latest first.
  lately: "SELECT lane, model, way, params, rows, columns, classes, look, ms FROM ml_runs WHERE finishedAt IS NOT NULL AND finishedAt > @from AND status = 'done' AND kind <> 'file' ORDER BY finishedAt DESC LIMIT 200",
  // After a start: how fast files came in, and who was served last.
  filesLately: "SELECT rows, columns, passes, ms FROM ml_runs WHERE finishedAt IS NOT NULL AND finishedAt > @from AND status = 'done' AND why IS NULL AND kind = 'file' ORDER BY finishedAt DESC LIMIT 20",
  servedLately: 'SELECT lane, owner, finishedAt FROM ml_runs WHERE finishedAt IS NOT NULL AND finishedAt > @from AND startedAt IS NOT NULL ORDER BY finishedAt DESC LIMIT 1000',
  watchedRuns: 'SELECT id, bytes, finishedAt FROM ml_runs WHERE owner = @owner ORDER BY createdAt DESC, id DESC LIMIT 30 OFFSET @from',
  quietRuns: 'SELECT id, bytes, finishedAt FROM ml_runs WHERE finishedAt IS NOT NULL AND finishedAt > @from AND finishedAt < @now ORDER BY finishedAt LIMIT 200',
  knownDatasets: 'SELECT id FROM ml_datasets WHERE id IN (SELECT value FROM json_each(@ids))',
  knownRuns: 'SELECT id FROM ml_runs WHERE id IN (SELECT value FROM json_each(@ids))',
  knownModels: 'SELECT id FROM ml_models WHERE id IN (SELECT value FROM json_each(@ids))',
  nextDatasets: 'SELECT id, owner FROM ml_datasets WHERE id > @after ORDER BY id LIMIT 200',
  nextModels: 'SELECT id, owner FROM ml_models WHERE id > @after ORDER BY id LIMIT 200',

  addDay: `INSERT INTO ml_days (day, model, lane, ending, runs, ms, waitedMs, memory, temperature) VALUES (@day, @model, @lane, @ending, 1, @ms, @waitedMs, @memory, @temperature)
    ON CONFLICT (day, model, lane, ending) DO UPDATE SET runs = runs + 1, ms = ms + @ms, waitedMs = waitedMs + @waitedMs, memory = max(memory, @memory), temperature = nullif(max(coalesce(temperature, -99), coalesce(@temperature, -99)), -99)`,
  days: 'SELECT * FROM ml_days WHERE day >= @from ORDER BY day DESC',
  dropDays: 'DELETE FROM ml_days WHERE day < @before',
};

export const QUERIES = { ...OF_VISITORS, ...OF_SERVER };
