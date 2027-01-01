# Machine learning: training on the server and on the graphics card (`/api/ml`)

People train a model on sample data or on their own, in the browser (nothing
here is asked then), on this server, or on the graphics card of the PC.

```
browser ── POST /api/ml/runs ──► API ── row in SQLite, place in the line
                                  │
          server ─────────────────┤ one child process, lowest priority, 300 MB, the same model.js as the page
          graphics card ──────────┤ ml_queue ──► worker on the PC ──► /api/gpu-worker/ml-*
                                  ▼
browser ◄── SSE /runs/:id/events ── every event has a number, so a dropped stream goes on where it stopped
```

## Who is asking

| | sent by the page | whose work it is |
|---|---|---|
| signed in | the cookie `sid_player` (`credentials: 'include'`) | the account, on every device |
| guest | the header `X-Client-Key`: 32 to 64 of `[A-Za-z0-9_-]`, the key this browser already has for likes | this browser |

Send both, always. Who is signed in is asked of `services/player`, there is no other login.

- The door is that of `/api/player`: **every** request needs an `Origin` of our page, and
  whatever is not a GET also `X-Player: 1` and a `Content-Type` of `application/json` or
  `application/octet-stream` (a stop or a DELETE without a body too). Else 403 `FORBIDDEN`.
- No cookie, or one that stands for nothing: a guest. No key either: 400 `CLIENT_KEY`.
  Only `GET /status` and `GET /sets` answer without both. There is never a 401 in `/api/ml`.
- Joining or logging in takes the guest's work along (the login sends `X-Client-Key` already),
  and so does the next request of somebody signed in. All of it or nothing: when the account
  has no room for it, it stays with the browser, and `status.you.left` says how much that is.
  After that the key alone opens nothing of it any more.
- An id of somebody else answers exactly like one that doesn't exist: 404 `NOT_FOUND`.
- Deleting the account deletes its data sets, runs, events and models in the same step.

## REST

Answers are `{ status, message, data }`; below is `data`. A refusal is `{ status: false, message, code, retryAfterMs?, data? }`,
and `message` is a sentence for the visitor. Times are milliseconds since 1970, sizes are bytes.

| | Path | Body → data |
|---|---|---|
| GET | `/status` | → `Status` |
| GET | `/sets` | → `{ items: [{ id, title, task, rows: { server, gpu }, features, classes }] }`, the sample sets that can be made here |
| POST | `/runs` | `NewRun` as JSON, or a pack (see below) → **202** `{ run }` |
| GET | `/runs?model=&dataset=&status=&after=&limit=` | → `{ items: [Run], next }`, newest first. `next` goes into `after`, null at the end. `limit` 1 to 50, usually 20 |
| GET | `/runs/compare?ids=a,b,c` | 2 to 6 ids → `{ runs: [Run + { result, curves }], differ: ['params.k', 'way', …] }` |
| GET | `/runs/:id` | → `{ run: Run + { result, curves } }` |
| GET | `/runs/:id/events?after=<seq>` | SSE, see below |
| POST | `/runs/:id/stop` | → `{ run }`. Waiting: ends at once. Running: within a second |
| PATCH | `/runs/:id` | `{ name }` → `{ run }` |
| DELETE | `/runs/:id` | → `{ deleted: true }`, with its events and its model. A running one is stopped |
| GET | `/runs/:id/model` | → `Model + { state }` |
| GET | `/models?model=&after=&limit=` | → `{ items: [Model], next }` |
| GET | `/models/:id` | → `Model + { state }` |
| PATCH / DELETE | `/models/:id` | `{ name }` → `{ model }` / → `{ deleted: true }`. The run stays |
| POST | `/datasets` | a pack → **201** `{ dataset }` |
| GET | `/datasets?after=&limit=` | → `{ items: [Dataset], next }` without the recipe |
| GET | `/datasets/:id` | → `{ dataset: Dataset + { recipe, runs } }`, `runs`: how many were trained on it |
| GET | `/datasets/:id/rows` | → the pack as it was sent, `application/octet-stream` |
| PATCH | `/datasets/:id` | `{ name?, recipe? }` → `{ dataset }` |
| DELETE | `/datasets/:id` | → `{ deleted: true, runs, models }`. Its rows, all runs on it and their models go at once. Say so before |

```
NewRun   { model, way?, params?, seed?, where: 'server' | 'gpu', name?, look?, data }
  data     { set: 'id', rows, seed?, options? }                 a sample set, made here
         | { dataset: 'id', recipe? }                           own data that is saved. Without a recipe: the saved one
         | { d, x: [n × d numbers], y?: [n numbers], classes?, names? }    small own data inside the JSON: up to 40,000 numbers
  look     true: also views for the stage. Only when rows × features is at most 20,000, else it is ignored (run.look says what counts)
  What is missing gets the model's own defaults. Every setting is brought into the limits of model.params here again:
  run.params is what really runs.

Run      { id, name, model, way, params, seed, where, look, status: 'queued' | 'running' | 'done' | 'failed' | 'stopped', position,
           data: { kind: 'set' | 'dataset' | 'own', id, rows, features, classes }, phase, step, of, scores: { test: {…}, train: {…} } | null,
           code, error, modelId, createdAt, startedAt, finishedAt, ms, memory, temperature }
           position 1 = next. ms: time at work. memory: the most it took. temperature: the highest, card only. data.id is null for 'own'
result   what runModel() of core/run.js gives for these data, at most 1 MB, the same from all three places. Null until it is done
curves   { step: [0, 1, …], loss: [12.4, …], … }   every value of the frames over the steps, at most 1,000 points each. null where a frame had none
Model    { id, runId, name, model, way, params, data, scores, bytes, createdAt }     state: what model.save() gave; model.load(state) brings it back
Dataset  { id, name, source, rows, columns: [Column], bytes, createdAt, updatedAt }
Column   { name, kind: 'number' | 'class', classes?: ['red', …], unit?: 'date' | …, missing }
Status   { you: { signedIn, runsLeft, secondsLeft: { server, gpu }, waiting, bytes, maxBytes, datasets, runs, models, left: null | { datasets, runs, models, bytes } },
           server: { on, running, waiting }, gpu: { on, busy: null | 'ml' | 'other', waiting, temperature, memoryFree, memoryTotal, models: [slug] | null, seenAt },
           limits: { every number of the table below } }          you is null without key and cookie
```

Ids are 22 random characters (128 bits). Nobody's rows are in an address, a log or an error.

### The pack: numbers as bytes

For `POST /datasets`, `POST /runs` with more than a few numbers, `GET /datasets/:id/rows` and the job of the worker.
Little-endian, `Content-Type: application/octet-stream`, may be sent with `Content-Encoding: gzip`.

```
byte 0    'MLP1'
byte 4    uint32, length H of the head
byte 8    the head: H bytes of JSON in UTF-8, then zero bytes up to the next multiple of 8
then      n × d values, row after row, then n values of y when head.y is true.        All of head.type: 'f64' | 'f32' | 'u8'
```

| for | head |
|---|---|
| a data set | `{ n, d, type, name, source?, columns: [Column], recipe? }`, d = columns.length, no y. A missing value is NaN (so not with `u8`), a class is its index in `classes` |
| a run | `{ n, d, type, y: true \| false, classes?, names?, run: NewRun without data }`. No NaN: these are numbers that are ready for the model |
| a job of the worker | see there |

```js
export function pack(head, X, y) {                       // X, y: typed arrays of one kind
  const text = new TextEncoder().encode(JSON.stringify(head)), at = (8 + text.length + 7) & ~7
  const out = new Uint8Array(at + X.byteLength + (y?.byteLength ?? 0))
  out.set([77, 76, 80, 49]); new DataView(out.buffer).setUint32(4, text.length, true); out.set(text, 8)
  out.set(new Uint8Array(X.buffer, X.byteOffset, X.byteLength), at)
  if (y) out.set(new Uint8Array(y.buffer, y.byteOffset, y.byteLength), at + X.byteLength)
  return out
}
```
```python
head = json.loads(raw[8:8 + H]); at = (8 + H + 7) & ~7; X = np.frombuffer(raw, dtype, n * d, at).reshape(n, d)
```

`source` is a word (`file`, `made`, `typed`, `sample`). `recipe` is the JSON of DATA: which column is the answer, which are used, what happens to
missing values. This server only keeps it (32 KB at most) and hands it to `prepare()`.

### What this server needs from `src/ml/data` (owner DATA)

One file, `src/ml/data/server.js`, copied here with what it imports. Numbers only, no DOM, no fetch, chance only from core/rng.js:

```js
export const SETS                                   // [{ id, title, task, rows: { server, gpu }, features, classes }]   rows: the most that make sense there
export function makeSet(id, { rows, seed, options }) // → { X, y, n, d, classes, names: { x: […], y, classes: […] } }   y null where there is none. n may be less than rows
export function prepare({ n, columns, values }, recipe) // values: Float64Array n × columns.length, NaN = missing → the same shape as makeSet
```
A recipe or option that makes no sense throws an Error with `friendly = true` and a sentence for the visitor; it never contains a value of the data.

## Event stream

`text/event-stream`. Read it with `fetch` and a stream reader, because `EventSource` can't send the key. Each event is
`id: <seq>`, `event: <type>`, `data: { seq, type, at, … }`. `seq` rises by one. Lines with `: hb` are a heartbeat. The stream ends after a terminal
event. Come back with `?after=<last seq>` (or `Last-Event-ID`); nothing is missed. It also ends when the run goes to an account by a login: open it again.

| type | fields | |
|---|---|---|
| `run.queued` | `position`, `where` | again each time the place in the line changes |
| `run.started` | `attempt`, `rows`, `features` | `attempt` > 1: the server was restarted and it begins anew. Clear what was drawn |
| `run.progress` | `phase`, `step`, `of`, `say?`, `eq?`, `put?`, `points: [{ step, loss, … }]`, `views?`, `ms`, `memory`, `temperature?` | at most four a second, fewer later. The frame is the newest one, `points` has the values of all since the last event (thinned out when there are thousands), `views` everything that changed since then |
| `run.done` | `run`, `result` | terminal. Then `GET /runs/:id/model` |
| `run.failed` | `run`, `code`, `message` | terminal |
| `run.stopped` | `run` | terminal. The curves so far stay, there is no model |

## Limits

All in `config.js`, each can be changed with an environment variable, `GET /status` tells them.

| | guest | signed in | for everybody |
|---|---|---|---|
| runs started in a minute | 6 | 6 | 30 |
| runs in a day (UTC) | 60 | 120 | 2,000 |
| time at work in a day, server | 20 min | 40 min | 8 h |
| time at work in a day, card | 10 min | 20 min | 3 h |
| waiting or running at once | 2 | 3 | server 20, card 10 |
| room for data sets, runs and models | 40 MB | 120 MB | 768 MB |
| data sets / runs / models kept | 10 / 60 / 20 | 60 / 400 / 100 | |
| kept after the last use | 14 days | 365 days | |

An address counts too: runs and time twice those of a guest, new data 200 MB a day, 300 requests a minute, 12 open streams.

| | server | card |
|---|---|---|
| one run | 5 min | 10 min |
| memory | 200 MB planned (`cost().bytes` and the data), ended at 300 MB | 3 GB |
| steps of arithmetic, `cost().ops` | 3 · 10¹¹ | 10¹⁴ |
| waits at most | 30 min | 10 min |
| rows × features | 20,000,000 from sample sets | 200,000,000 |

One pack or data set: 8 MB, 200,000 rows, 1,000 columns, 200 classes. JSON bodies: 1 MB and 50,000 parts. Names 80 characters. Numbers between −10¹⁵ and 10¹⁵.
A trained model: 8 MB as JSON. A run on the server whose model takes fewer than `needs.rows[0]` rows or another kind of y is refused before it waits.

## Codes

| HTTP | code | |
|---|---|---|
| 400 | `CLIENT_KEY`, `VALIDATION` (`field` says what), `UNFIT` (model and data don't go together) | |
| 403 | `FORBIDDEN` | not from our page |
| 404 | `NOT_FOUND`, `NO_MODEL` (no such model here, or not there: `where`) | |
| 409 | `NO_RESULT` (no model yet, or none was kept) | |
| 413 | `TOO_LARGE` (the body), `TOO_BIG` (too much for this place; `data: { rows }` = how many rows would fit, `data.where` = a place that can do it) | |
| 429 | `RATE_MINUTE`, `RATE_DAY`, `TIME_USED`, `TOO_MANY` (waiting already), `BUSY`. With `retryAfterMs` | |
| 503 | `GPU_OFF` (`data: { server: true \| false }`: can the server take it instead?), `QUEUE_FULL`, `NOT_AVAILABLE` (the tables wait for a copy of the database) | |
| 507 | `FULL` (own room, or too many kept), `DISK_FULL` | |

Codes of a run that failed: `MEMORY`, `TIMEOUT`, `BAD_NUMBERS` (the training ran away: NaN or infinite), `UNFIT`, `HOT`, `GPU_LOST`, `WAITED` (waited too long),
`INTERRUPTED`, `FAILED`. Each has its sentence in `error`.

## The worker of the graphics card (`/api/gpu-worker/ml-*`, owner GPU)

All with `Authorization: Bearer <GPU_WORKER_TOKEN>`, else 401. The queue `ml_queue` (durable, dead letters to `ml.dlx` → `ml_failed_queue`) only says
that there is something: `{ "runId": "…", "enqueuedAt": … }`. The row here decides. Prefetch 1. Ack when the run is over, whatever its end; nack without
requeue only when the message itself can't be read.

| | Path | |
|---|---|---|
| POST | `/ml-beat` | every 20 s, also without work: `{ workerId, temperature, memoryFree, memoryTotal, busy: null \| 'ml' \| 'other', models: [slug] }` → `{ ok: true }`. The card counts as on for 60 s after it. `{ workerId, off: true }` when the worker closes |
| GET | `/ml-next` | without the broker: → `{ runId }` of the next that waits, or `{ runId: null }` |
| GET | `/ml-job/:runId?workerId=` | takes the run and → its pack. 410 `GONE` when it was stopped, deleted, has waited too long or is somebody else's: ack and forget it |
| POST | `/ml-progress` | `{ runId, workerId, phase, step, of, say?, eq?, put?, points: [{ step, … }], views?, temperature, memory }` → `{ ok: true, stop: false }`. At least every 10 s, at most four a second |
| POST | `/ml-complete` | `{ runId, workerId, result, state, ms, temperature, memory }` → `{ ok: true }` |
| POST | `/ml-failed` | `{ runId, workerId, code: 'MEMORY' \| 'HOT' \| 'TIMEOUT' \| 'BAD_NUMBERS' \| 'FAILED', message? }`. The message is for our log, without a value of the data; the visitor reads our sentence for the code |
| POST | `/ml-stopped` | `{ runId, workerId }`, after `stop: true` |

- Head of the job's pack: `{ runId, model, way, params, seed, look, task, n, d, type: 'f32' | 'f64', y, classes, names, budget: { ms, memory, temperature }, data: { kind, set? } }`.
  The server makes the numbers, also those of sample sets, so the PC needs no code of DATA. Up to 40 MB then `type` is `f32`.
  Sample sets over that come without numbers, `data: { kind: 'set', set: { id, rows, seed, options }, make: true }`, n = rows: then the PC makes them, or answers `failed`.
- `stop: true` is also the answer when the run was deleted meanwhile, or taken from this worker because it was silent for 45 s (the run ends as `GPU_LOST` then).
- `result`, `state`, `points` and `views` have the shapes of the browser: what `runModel()` and `model.save()` of the same model give, so that `model.load(state)` predicts in the page.
- No NaN and no Infinity in JSON: null. `memory` and `memoryFree` in bytes, `temperature` in °C. A body can have 50 MB; `state` 8 MB, `result` 1 MB, one progress 256 KB.
- When a run is over, whatever its end, the PC keeps nothing of its data.

## For the owner

`GET /api/admin/ml` (vault): what runs and waits, runs by model, place and end for 30 days, time at work, the most memory, the highest temperature, room taken. Counts and sizes
only. The view of the database in the settings doesn't open the tables of this section.

## Files

| | |
|---|---|
| `config.js`, `errors.js` | every number, refusals |
| `who.js` | account or browser, taking a guest's work along |
| `schema.js`, `store.js` | tables and every query of visitors, each with the owner in it. `inside.js`: those of the lanes, by run |
| `pack.js`, `input.js`, `limits.js` | the bytes, every check of what was sent, counters |
| `lane.js`, `../../workers/mlRun.js`, `mlWatch.js` | the server: one child, memory, time, stop |
| `card.js` | the graphics card: queue, beat, lost workers |
| `runs.js`, `datasets.js`, `stream.js`, `sweep.js`, `owner.js` | |
| `shared/` | copies of `core`, `data` and `models/*/model.js` of the website. `node scripts/copy-ml.mjs <website>` makes them, `--check` compares |

`npm run test:ml`.
