# Machine learning: training on the server and on the graphics card (`/api/ml`)

People train a model on sample data or on their own, in the browser (nothing
here is asked then), on this server, or on the graphics card of the PC.

```
browser ── POST /api/ml/runs ──► API ── a line in SQLite, a place in the line
                                  │
          server ─────────────────┤ one child process, lowest priority, 300 MB, the same model.js as the page
          graphics card ──────────┤ ml_queue ──► worker on the PC ──► /api/gpu-worker/ml-*
                                  ▼
browser ◄── SSE /runs/:id/events ── every event has a number, so a dropped stream goes on where it stopped
   └── PUT /runs/:id/pieces/:pass/:part ── a large file, piece by piece, when the run asks for it
```

One run at a time on the server, one on the card. Everybody else stands in a line, one for each of the two.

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
- Joining or logging in takes the guest's work along, when `POST /player/join`, `login` or `recover` comes
  with `X-Client-Key`, and so does the next request here with both. All of it or nothing: when the account
  has no room for it, it stays with the browser, and `status.you.left` says how much that is.
  After that the key alone opens nothing of it any more.
- A page on another address than this server: the answers allow our page only (`Access-Control-Allow-Credentials`), and
  `X-Piece-Sum` and `Content-Encoding` are among the headers it may send.
- An id of somebody else answers exactly like one that doesn't exist: 404 `NOT_FOUND`.
- Deleting the account takes its data sets, runs, events and models in the same step.

## REST

Answers are `{ status, message, data }`; below is `data`. A refusal is `{ status: false, message, code, retryAfterMs?, data? }`,
and `message` is a sentence for the visitor. Times are milliseconds since 1970, sizes are bytes.

| | Path | Body → data |
|---|---|---|
| GET | `/status` | → `Status` |
| GET | `/sets` | → `{ items: [{ id, title, task, rows, features, classes, most: { server, gpu }, only? }] }`: the sample sets that can be made here. `rows`: how many there are usually, `most`: how many can be asked for. Real ones have as many as they have, whatever is asked. `only: 'gpu'`: no other place has it |
| POST | `/runs` | `NewRun` as JSON, or a pack (see below) → **202** `{ run }` |
| GET | `/runs?model=&dataset=&status=&after=&limit=` | → `{ items: [Run], next }`, newest first. `next` goes into `after`, null at the end. `limit` 1 to 50, usually 20 |
| GET | `/runs/compare?ids=a,b,c` | 2 to 6 ids → `{ runs: [Run + { result, curves }], differ: ['params.k', 'way', …] }` |
| GET | `/runs/:id` | → `{ run: Run + { result, curves } }` |
| GET | `/runs/:id/events?after=<seq>` | SSE, see below |
| POST | `/runs/:id/stop` | → `{ run }`. Waiting: ends at once. Running: the training ends at once and `run.stopping` is true; the scores and the model of what was learned so far come within five seconds (card: six), with `run.stopped` |
| POST | `/runs/:id/pause` | → `{ run }`. Only a run with a file: it gives back the slot or its place and keeps what it has learned |
| POST | `/runs/:id/resume` | `{ print? }` → `{ run }`: back into the line. With a file `print` must be the same as at the start, else 409 `OTHER_FILE` |
| POST | `/runs/:id/move` | `{ where }` → `{ run }`: to the line of the other place, for a run that waits or pauses. What it had learned begins anew there |
| PUT | `/runs/:id/pieces/:pass/:part` | one piece of the file, see *A large file* |
| PATCH | `/runs/:id` | `{ name }` → `{ run }` |
| DELETE | `/runs/:id` | → `{ deleted: true }`, with its events and its model. A running one ends at once, also while it is stopping |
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
NewRun   { model, way?, params?, seed?, where: 'server' | 'gpu', name?, look?, passes?, request?, data }
  data     { set: 'id', rows?, seed?, noise? }                  a sample set, made here
         | { dataset: 'id', recipe? }                           own data that is saved. Without a recipe: the saved one
         | { d, x: [n × d numbers], y?: [n numbers], classes?, columns?, target?, from? }    small own data inside the JSON: up to 40,000 numbers
                                                                from: of so many rows these are a sample. Only kept and shown
         | { file: {…}, stats: {…} }                            a large file, in pieces. See below
         | null                                                 a model that needs no data
  look     true: also views for the stage. Only when rows × features is at most 20,000 and the run fits its time and memory with them, else it is ignored (run.look says what counts)
  passes   how often a file is gone through, for models that leave it open. It is brought into the limits of the model
  request  22 random characters of [A-Za-z0-9_-]. The same order with the same `request` comes back as the run that is there already, so a
           retry after a lost answer never starts two
  What is missing gets the model's own defaults. Every setting is brought into the limits of model.params here again:
  run.params is what really runs.

Run      { id, name, model, way, params, seed, where, look,
           status: 'queued' | 'feeding' | 'running' | 'paused' | 'done' | 'failed' | 'stopped',
           position, inLine, estimateMs,                         position 1 = next, 0 when it doesn't wait. inLine: how many wait there. estimateMs: until it begins, null when unknown
           data: { kind: 'set' | 'dataset' | 'own' | 'file' | 'none', id, rows, features, classes, from },     id is null for 'own' and 'file'
           phase, step, of, scores: { test: {…}, train: {…} } | null, code, error, modelId, createdAt, startedAt, finishedAt,
           ms, memory, temperature,                              ms: time at work. memory: the most it took. temperature: the highest, card only
           early: 'time' | 'memory' | null,                      it is done, but that ended it early: `result.stopped`, also in lists. null when the visitor stopped it (that is the status 'stopped'), and for runs that were done before there was this field
           stopping,                                             true from the stop until `run.stopped`; status is still 'running' then
           feed: Feed | null, passes, pauses, why, until }       only with a file. feed: as long as it is not over. why, until: of the last pause
result   what core/worker.js gives to the page for these data (without what is in `thinned` below), the same from all three places. Null until it is done
curves   { step: [0, 1, …], loss: [12.4, …], … }   every value of the frames over the steps, at most 1,000 points each. null where a frame had none
Model    { id, runId, name, model, way, params, data, scores, bytes, createdAt }     state: what model.save() gave; model.load(state) brings it back
Dataset  { id, name, source, rows, columns: [Column], bytes, createdAt, updatedAt }
Column   { name, kind: 'number' | 'class', classes?: ['red', …], missing? }            as in src/ml/data/shape.js
Status   { you: { signedIn, runsLeft, secondsLeft: { server, gpu }, bytesLeft, waiting, bytes, maxBytes, datasets, runs, models, left: null | { datasets, runs, models, bytes } },
           server: { on, running, waiting, estimateMs, pace },   estimateMs: how long a new run would wait now
           pace: { startMs, stepMs, mostMs, models: { slug: { stepMs, mostMs } } }      how long a run takes there: startMs + cost().ops × stepMs. Above mostMs it is refused (`Limits`).
                                                                       Both numbers from models[slug], when it is there: the models that two runs have shown
           gpu: { on, busy: null | 'ml' | 'other', waiting, estimateMs, pace, temperature, warm, memoryFree, memoryTotal, models: [slug] | null, seenAt },
           limits: { the numbers of the tables below that are yours } }    you is null without key and cookie. warm: it cools down and takes nothing right now
```

Ids are 22 random characters (128 bits). Nobody's rows are in an address, a log or an error.

**A large result is thinned**, here and on the PC by the same rule (`thin.js`): `rows.train` is null above 20,000 rows. Of the rows held back at most
`k = ceil(rows × width / 100000)`, width = 3 + the number of classes if there is `proba`, every k-th is kept, from the first: `held.every = k`, and
`held.predictions`, `held.proba`, `held.y` (their true answers) and `rows.test` have only those. `held.rows`, `held.confusion` and the scores are
of all. `seen` has its `confusion` and `rows` only. Numbers have 6 digits. What is still larger than 1 MB comes without `held.proba`.

### The pack: numbers as bytes

For `POST /datasets`, `POST /runs` with more than a few numbers, `GET /datasets/:id/rows`, a piece of a file and the job of the worker.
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
| a run | `{ n, d, type, y: true \| false, classes?, columns?, target?, from?, run: NewRun without data }`. No NaN: these are numbers that are ready for the model |
| a piece | `{ n, d, type: 'f32' \| 'f64', y, pass, part, of, from }`, or `spans: [[from, rows], …]` in place of `from` when its rows lie in several places of the file, see below |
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

One file without a window: `src/ml/data/server.js`, with `SETS`, `makeSet(id, { rows, seed, options })` and for own data that is saved:

```js
export function prepare({ n, columns, values }, recipe) // values: Float64Array n × columns.length, NaN = missing → { X, y, n, d, columns, target, classes }, see shape.js
```
A recipe that makes no sense throws an Error with `code: 'input'` and a sentence for the visitor; it never contains a value of the data.

## A large file, in pieces

Only for models with `stream` in model.js. All others get a fair sample from the browser and are an ordinary run with `data.from`.
The browser goes through the file once by itself, then orders the run. Nothing is sent before the run asks for it.

```
data.file   { print: { size, modified, sum }, size, rows, parts, bytes, d, classes: [names] | null, columns: [Column], target }
              print: to know the file again. sum (or check): SHA-256 of its first 1 MB in hex. For rows made from a seed: { size: 0, modified: 0, sum: of the settings }
              size: rows of one piece, at most 65,536 (the last one can have fewer). rows: that are used. parts: pieces in one pass.
              bytes: of all packs of one pass, about. How large the file itself is stands in print.size
data.stats  { n, mean: [d], scale: [d], min: [d], max: [d], classes?: [rows of each class], target?: { mean, scale, min, max } }
            classes when the column to predict has classes, target when it has numbers (then it is needed)
```

**One piece**: `PUT /runs/:id/pieces/:pass/:part`, the body a pack, `gzip` if that helps. Both numbers count from 0. At most 65,536 rows and 4 MB of numbers, all of
about one size. `head.from`: number of its first row in this pass, among the rows that are used. `X-Piece-Sum`: CRC-32 of the pack before gzip, 8 hex digits.

| answer | |
|---|---|
| 200 `{ taken: true }` | |
| 200 `{ taken: false, have: true }` | it is here or learned already. Nothing is learned twice |
| 409 `NOT_WANTED`, `data: { feed }` | send what stands in `want` instead. Also when its place was taken by somebody else's turn |
| 422 `SUM` | damaged on its way, send it again |
| 400 `VALIDATION` | its numbers or its head don't fit this run |
| 404, 410 `OVER` | the run is gone or has ended |
| 408 `TOO_SLOW` | less than 160 KB of it came in 10 s, or it took more than 90 s. Said at once, and the connection is closed |
| 411 `VALIDATION` | `Content-Length` is missing. A browser always sends it |
| 429 `RATE_MINUTE`, `PIECES_USED`, 503 `BUSY` | with `retryAfterMs`. Wait longer each time, with some chance in it |

```
Feed     { want: [[pass, part], …], pass, passes, part, parts, window: { bytes, max }, until }
           pass, part: the piece the run learns next. window: of this run, here now. until: when the first of `want` has to be here, null when there is time
```

- **A run with a file always has a wish that is true**, until it is over. Without a window (queued, behind another one, paused) it is `want: []`, `window: { bytes: 0, max: 0 }`, `until: null`, and `pass`, `part`
  say with which piece it goes on. It is sent when a run loses its window and when a stream opens, it stands in `GET /runs/:id`, and a 409 `NOT_WANTED` has the one of that moment in `data.feed`.
  In the line that refusal has `retryAfterMs` too when the wait is known, 5 s to 60 s: a hint for a page whose stream is silent. The next `run.feed` that wants something always counts first.

- **Pull, never push.** `want` is what should be sent now, in this order; the newest `run.feed` replaces the one before, and a piece stays in it until it is here. After a lost
  connection `GET /runs/:id` has the same. Send at most 4 at the same time.
- **The window.** For a run that works at most 64 MB are kept or on their way, for the next in line 16 MB (status `feeding`), for nobody else anything. They are in memory, never on the disk.
  A piece has its place before its first byte is read, and is thrown away when it was learned.
- **The line** is fair: one run of everybody, then the second one of everybody. Who comes new stands before the second run of others. A run with a file gets the slot only when its next piece is here.
- **Time.** While others wait, a run with a file gives back the slot after 2 minutes (server) or 3 (card), at the next piece. What it has learned is kept, and it stands in the line again. That
  costs it nothing: it goes on with exactly the state it had.
- **Late.** When the next piece doesn't come within 20 s, the slot goes to somebody else, and so it does while that piece is still on its way: a slow line costs nobody else their time. An empty slot
  waits 5 s for the first byte. The run goes back into the line, and the third time in a row it pauses (`why: 'late'`); one that never sent anything pauses the first time.
- **Away.** When nobody listens to the events of a run with a file for 10 s and it would be its turn, it pauses (`why: 'away'`). The page opens again, the visitor picks the same file, `resume`.
- A paused run is kept for 3 days with all it has learned, then it ends with `LEFT`.
- A restart of the server: the run goes on from what was last kept (every 30 s, and at an orderly end at the last piece). Its pieces after that are asked for again.
- One run may work for 15 minutes in all on the server, 30 on the card, and its daily time counts as for any other. When the day's time is used up in the middle of it, it pauses (`why: 'time'`);
  when the card is off or does something else for 10 minutes, too (`why: 'card'`).
- What all its pieces weigh is asked at the order already: more than is left for today is refused with `PIECES_USED` then, and not in the middle.

### What the child needs from `src/ml/core/stream.js` (owner STREAM)

`piecesFrom({ info, next })` and `runStream(model, source, { params, way, seed, passes, budget, resume, look: false })` as STREAM described them: `next({ pass, part })` → `{ X, y, n, from }` or null
when there is none now, then the run ends with `result.paused = { at: [pass, part], keep }` and goes on with `resume: { at, keep }`; `run.pause()` does the same from outside at the next
border of a piece. `passesOf(model, params, way)` tells how many passes there will be, with the one for the scores if there is one: the line has to know before the run begins.

## Event stream

`text/event-stream`. Read it with `fetch` and a stream reader, because `EventSource` can't send the key. Each event is
`id: <seq>`, `event: <type>`, `data: { seq, type, at, … }`. `seq` rises by one. Lines with `: hb` are a heartbeat. The stream ends after a terminal
event. Come back with `?after=<last seq>` (or `Last-Event-ID`); nothing is missed. It also ends when the run goes to an account by a login: open it again.

| type | fields | |
|---|---|---|
| `run.queued` | `position`, `inLine`, `estimateMs`, `where`, `why: 'new' \| 'slice' \| 'late' \| 'restart' \| 'busy' \| 'resumed' \| 'moved'` | it stands in the line. `busy`: the server was too busy to begin, once more. `estimateMs` is null while nobody can say: the card is off, or a file stands before it and none came here yet, so the speed of the lines isn't known |
| `run.place` | `position`, `inLine`, `estimateMs` | **without `seq`**, only the newest counts: each time the place changes, and when the stream opens |
| `run.started` | `attempt`, `goesOn`, `rows`, `features` | `goesOn: false` with `attempt` > 1: it begins anew, clear what was drawn. `true`: it goes on after a pause |
| `run.feed` | the fields of `Feed` | **without `seq`**, only the newest counts. It comes when the stream opens, when `want` changes (also to nothing), and every 5 s while something is missing |
| `run.progress` | `phase`, `step`, `of`, `frames?` or `say?`, `eq?`, `put?`, `views?`, `points: [{ step, loss, … }]`, `pieces?: [[pass, part], …]`, `ms`, `memory`, `temperature?` | at most four a second, fewer later; a quick run that is watched can send up to 16 at once. The frame is the newest one, `points` has the values of all since the last event (thinned out when there are thousands), `views` everything that changed since then, `pieces` what was learned and let go since then. `frames`: see below |
| `run.paused` | `why: 'late' \| 'away' \| 'visitor' \| 'time' \| 'card'`, `until` | it needs `resume` |
| `run.stopping` | `within` | it was told to stop: say so now. `run.stopped` follows within so many ms, with the scores and the model if it had learned something and was quick enough |
| `run.done` | `run`, `result`, `notKept?: 'FULL' \| 'TOO_LARGE' \| 'DISK_FULL'` | terminal. Then `GET /runs/:id/model`, unless `notKept` says why there is none |
| `run.failed` | `run`, `code`, `message` | terminal |
| `run.stopped` | `run`, `result`, `notKept?` | terminal. The curves so far stay. With `result` and `run.modelId` when the model could still give what it had |

**`frames`** is there when a run with `look` had several frames since the last event: `[{ phase, step, of, say?, eq?, put?, values?, views? }, …]`, in order, the newest at the end. Then the
event has no `say`, `eq`, `put` and `views` of its own: show the frames one after the other. Every frame of the run is there once, with its phase, words and values. **Not every one has `views`**:
pictures are large (the coloured ground of a plane has 20 to 30 KB), so as many have them as there is room for, evenly spread, the first and the newest always. Where there are none the picture
before stays; what a left out picture had changed is in the next one. There is room for 2 MB of frames in a run, about 60 planes with a ground or every picture of anything else: a third of what
is left at each moment, all of it at the end. What is too much for one event (128 KB) goes on in the next one. After that, or with more than 400 frames between two events, an event is the newest
frame again, with `views` as the sum of all changes, and has no `frames`. `points` has the values of the same frames in both. `field.v` and `field.p` of a plane are rounded to a thousandth of
their span, all other numbers to 6 digits.

A stream that is read slowly misses nothing: what it has no room for now comes from what is written down, one event after the other. Of `run.place` and `run.feed` only the newest waits.
Whoever reads nothing for 30 seconds is cut off and goes on with `?after=`.

The last 3 runs of a visitor can be watched again for 24 hours. After that a finished run has only its `result` and `curves`, its stream is empty and ends at once.

## Limits

All in `config.js`, each can be changed with an environment variable, `GET /status` tells them.

| | guest | signed in | for everybody |
|---|---|---|---|
| runs started in a minute | 6 | 6 | 30 |
| runs in a day (UTC) | 60 | 120 | 2,000 |
| time at work in a day, server | 20 min | 40 min | 8 h |
| time at work in a day, card | 15 min | 30 min | 3 h |
| pieces in a day | 8 GB | 24 GB | 150 GB |
| waiting, running or feeding at once | 2 | 3 | server 20, card 10 |
| paused at once | 2 | 5 | |
| room for data sets, runs and models | 40 MB | 120 MB | 768 MB, and never more than a quarter of what is free on the disk above its floor |
| data sets / runs / models kept | 10 / 60 / 20 | 60 / 400 / 100 | |
| kept after the last use | 14 days | 365 days | |
| pieces on their way | 4 a run | 4 a run | 16 |

An address counts too: runs and time twice those of a guest, pieces as many as somebody signed in (24 GB), new data 200 MB a day, 300 requests, 30 orders (also refused ones) and 1,200 pieces a minute, 12 open streams.
A piece counts as a piece only. Runs that pause count for what may be paused, and a new run is refused (`TOO_MANY`) while that is full.

| | server | card |
|---|---|---|
| one run | 5 min, 15 with a file | 10 min, 30 with a file |
| memory | 200 MB planned (`cost().bytes` and the data), ended at 300 MB | 3 GB |
| expected to take at most, without a file | 4 min 15 s: the 5 min without the 45 s for the scores. Twice as long for a model that was not seen here twice | 100 min: ten times the 10 min, see below |
| steps of arithmetic, `cost().ops`: only an outer wall | 10¹² | 10¹⁴ |
| how long the line may be when somebody comes | 30 min, else `QUEUE_FULL` with `data.estimateMs` | the same |
| waits for its first start at most | 90 min | 120 min, and 10 min while the card does something else or is off |
| rows × features | 20,000,000 from sample sets | 200,000,000 |
| rows of a sample set | what the set allows (`sets[].rows.server`) and the model takes (`needs.rows[1]`, what a browser can carry) | what the set allows (`sets[].rows.gpu`, up to 10,000,000); t-SNE 50,000 |

**How long a run is expected to take** decides whether it is let in: `cost().ops`, counted for the four fifths of the rows that are learned from, times what one step takes here (`pace.js`). That is
learned from the runs that are done. So that no strange run shuts a model out: the middle one of the last five runs of a model counts, one alone changes nothing, two have to agree; a run of less than 5 s can
only make a model quicker; one that used up its time says only "at least so long"; and no model counts as more than five times as slow as the usual pace, so a fifth of what usually fits is always let in and sets
it right. `cost()` is an upper bound, and on easy data some models end after a hundredth of it. So a model whose pace two runs have not shown yet may be expected to take twice as long: a run that is cut off still
gives a model, a refusal gives nothing. The pictures for watching never cost anybody the run: where it fits only without them, it trains without them (`run.look` is false). The refusal (`TOO_BIG`) says it: "That would take about 12 min, and a training on the server may take 5 min. Fewer rows or rounds help: with these settings 41,000 rows fit."
After a start the steps of the runs of the last 7 days are counted anew with the `cost()` of today. So a model with better costs needs no mark and no date, and its old runs still teach. The first
value for the server is 1.5 ns a step, 1.7 times the middle that `node tests/ml/speed.mjs` showed for 18 models on an ARM machine of GitHub (`pace.js` says why).
A run that used up its time is `done` with `result.stopped: 'time'`, its scores and the model as far as it got. The scores are not in the expected time: they take up to 20 s more, and then only some of the rows are scored
(`result.scored`).
On the card a step takes from 0.004 to 3 ns (measured with 56,000 pictures), because there the number of batches decides and `cost()` doesn't tell it. So only what is expected to take ten times too long is refused.

**Memory, all together at the worst.** The training 300 MB, above that it is ended. Short work on somebody's table (what a recipe makes of it, the pack for the card) is one more process, one at a
time, ended at 200 MB: the largest table, 200,000 rows × 40 columns, needs 180. Up to six wait for it at most 20 s, then `BUSY`. The API itself had 372 MB at the most, measured with the windows of both
lines full (129 MB), twelve people sending 8 MB at once and a table in preparation; quiet it has 117. So about 870 MB, and some 420 MB while one run trains and nobody sends a file.

**Nobody waits for somebody else's numbers.** The longest standstill of the API, at the largest sizes that are allowed, on a full PC: 17 to 53 ms (a data set of 8 MB saved, a pack of 15 MB made, 24 MB
kept and given out again, a model of 8 MB, a deletion). It was 573 and 753 ms when what is kept went through objects and the database.

One pack or data set: 8 MB, 200,000 rows, 1,000 columns, 200 classes. JSON bodies: 1 MB and 50,000 parts. Names 80 characters. Numbers between −10¹⁵ and 10¹⁵.
A trained model: 8 MB as JSON. What a pause keeps, the model and the rows for its scores: 24 MB. A run whose data don't have what `needs` in model.js asks for is refused before it waits.

## Codes

| HTTP | code | |
|---|---|---|
| 400 | `CLIENT_KEY`, `VALIDATION` (`field` says what), `UNFIT` (model and data don't go together) | |
| 403 | `FORBIDDEN` | not from our page |
| 404 | `NOT_FOUND`, `NO_MODEL` (no such model here, or not there: `where`) | |
| 408 | `TOO_SLOW` | a body that took too long |
| 409 | `NO_RESULT` (no model yet, or none was kept), `OTHER_FILE`, `NOT_WANTED`, `NOT_NOW` (pause, resume or move don't fit its status) | |
| 410 | `OVER` | a piece for a run that has ended |
| 411 | `VALIDATION` | no `Content-Length` |
| 413 | `TOO_LARGE` (the body), `TOO_BIG` (too much memory or time for this place; `data: { rows }` = how many rows would fit, 0 when fewer rows don't help, `data.where` = a place that can do it) | |
| 422 | `SUM` | a damaged piece |
| 429 | `RATE_MINUTE`, `RATE_DAY`, `TIME_USED`, `PIECES_USED`, `TOO_MANY` (waiting or paused already). With `retryAfterMs` | |
| 503 | `GPU_OFF` (`data: { server: true \| false }`: can the server take it instead?), `QUEUE_FULL` (`retryAfterMs`: when a place gets free, about), `BUSY` (with `retryAfterMs`), `NOT_AVAILABLE` (the tables wait for a copy of the database) | |
| 507 | `FULL` (own room, or too many kept), `DISK_FULL` (everybody's room) | |
| 500 | `FAILED` | |

Codes of a run that failed: `MEMORY`, `TIMEOUT`, `BAD_NUMBERS` (the training ran away: NaN or infinite), `UNFIT`, `HOT`, `GPU_LOST`, `WAITED` (waited too long), `BUSY` (could not begin, twice),
`LEFT` (paused for 3 days), `INTERRUPTED`, `FAILED`. Each has its sentence in `error`.

## The worker of the graphics card (`/api/gpu-worker/ml-*`, owner GPU)

All with `Authorization: Bearer <GPU_WORKER_TOKEN>`, else 401. The line is here, not in the queue: `ml_queue` (durable, dead letters to `ml.dlx` → `ml_failed_queue`) only ever gets
the one run whose turn it is, `{ "runId": "…", "enqueuedAt": … }`, when the card has nothing of ours. Prefetch 1. Ack when the run is over or was given back; nack without requeue only
when the message itself can't be read.

| | Path | |
|---|---|---|
| POST | `/ml-beat` | every 20 s, also without work: `{ workerId, temperature, memoryFree, memoryTotal, busy: null \| 'ml' \| 'other', warm?: true, models: [slug], sets?: [id] }` → `{ ok: true }`. The card counts as on for 60 s after it. `{ workerId, off: true }` when the worker closes |
| GET | `/ml-next` | without the broker: → `{ runId }` of the one whose turn it is, or `{ runId: null }` |
| GET | `/ml-job/:runId?workerId=` | takes the run and → its pack. 410 `OVER` when it was stopped, deleted, or isn't waiting: ack and forget it |
| GET | `/ml-piece/:runId/:pass/:part?workerId=` | a piece of a file. 200 with the pack and `X-Piece-Sum`, 204 after 10 s without one, and at once when the visitor has stopped the run (ask again: `stop: true` is in the answer to `/ml-progress`, and then the scores are still wanted), 409 `GIVE_BACK` (send `ml-keep` with `release`), 410 `OVER`. Asking for a piece says that all before it were learned |
| POST | `/ml-keep` | `{ runId, workerId, at: [pass, part], keep, release? }` → `{ ok: true, stop }`. Every 30 s without `release`, so that a crash costs little. With `release: true` the slot is given back. `at`: the next piece to learn, `keep` 24 MB at most. Above 2 MB in the binary form, see below |
| POST | `/ml-progress` | `{ runId, workerId, phase, step, of, frames? or say?, eq?, put?, views?, points: [{ step, … }], temperature, memory }` → `{ ok: true, stop: false, giveBack: false }`. At least every 10 s, at most four a second |
| POST | `/ml-complete` | `{ runId, workerId, result, state, ms, temperature, memory }` → `{ ok: true }`, also when it comes twice. 410 when the run is gone. Above 2 MB in the binary form |
| POST | `/ml-failed` | `{ runId, workerId, code: 'MEMORY' \| 'HOT' \| 'TIMEOUT' \| 'BAD_NUMBERS' \| 'UNFIT' \| 'FAILED', message? }`. The visitor reads our sentence for the code; only with `UNFIT` they read `message`, which names no value of the data |
| POST | `/ml-stopped` | `{ runId, workerId }`, after `stop: true` when there is nothing to keep. Else `/ml-complete` with `result.stopped: 'user'`, within five seconds: after six the server ends the run without it |

- Head of the job's pack: `{ runId, model, way, params, seed, look, task, n, d, type: 'f32' | 'f64', y, classes, columns, target, budget: { ms, memory, temperature }, data: { kind, set?, make? } }`.
  The server makes the numbers, also those of sample sets, so the PC needs no code of DATA. `budget.ms` is time at work, without cooling.
  Sample sets over 40 MB, and those that only the PC has (`sets` of its beat), come without numbers: `data: { kind: 'set', set: { id, rows, seed, noise }, make: true }`, n = rows, `noise` always a number.
- With a file: n and d of one pass, no numbers, `data: { kind: 'file', rows, parts, passes, stats, resume: { at, keep } | null }`. `giveBack: true` in the answer to a progress means the same as 409 `GIVE_BACK`.
- `stop: true` means that the visitor stopped it: end the training now, and send `/ml-complete` with what was learned. The server waits six seconds from the visitor's click, and the worker hears of it up to a second later.
- 410 `OVER`, from any of these, means that nobody wants anything of it any more: the run was deleted, has ended, or was taken from this worker because it was silent for 45 s (it ends as `GPU_LOST` then; one with a file goes back into the line). End the job at once.
- `result`, `state`, `points` and `views` have the shapes of the browser: what core/worker.js posts and what `model.save()` of the same model gives, so that `model.load(state)` predicts in the page.
- `frames` in a progress, when `head.look` is true: all frames since the last one, as in the event stream. This server chooses which pictures have room and makes events of them, so leave none of the words out; of the pictures 1 MB in one progress is plenty.
- No NaN and no Infinity in JSON: null. `memory` and `memoryFree` in bytes, `temperature` in °C. `state` 8 MB, `result` 1 MB after thinning, one progress 256 KB, with `frames` 1 MB.
- **Binary form** of `/ml-keep` and `/ml-complete`, `application/octet-stream`: the bytes `MLP1`, the length of the head as uint32 LE, the head (the same JSON without `keep` or `state`, UTF-8), zeros up to a multiple of
  8 bytes, and then one gzip of the JSON of `keep` or `state`, or nothing. It goes to the disk as it is, nobody here reads it. As JSON a body of these routes can have 2 MB: reading 24 MB of it would hold up everybody for half a second.
- When a run is over, whatever its end, the PC keeps nothing of its data.

## Where it is kept

| file | | copied every night? |
|---|---|---|
| `data/sid.db`, `ml_*` | whose it is, names, settings, scores, sizes | yes, so a deleted name stays in the copies for up to three days |
| `data/ml/private.db` | recipes, names of columns, events, results | no: what is deleted is gone at once, and its room is counted once |
| `data/ml/rows`, `inputs`, `keeps`, `states` | one file each: the rows of a data set, the numbers that came with an order, what a pause keeps, a trained model | no, as above |
| memory | the pieces of files | |

What is large is a file of its own because files can be read and written beside the event loop: in a database 24 MB held up everybody for half a second. Before a file goes it is filled with zeros.
Nothing in `data/ml` is reached except through its line in `sid.db`, where the owner stands. What happens when the process dies between the two
is at the top of `schema.js`: afterwards nobody can open what was being deleted, and the next start or the sweep clears the rest.

**How soon deleted means gone.** When the answer "deleted" goes out nobody can open it any more, and its files are being wiped. From `private.db` and its log, and a deleted name from `sid.db` and its log, it is gone
about a second later, and within ten when much is deleted at once. Should somebody read an old state of the file at that moment it is tried again until he is done, with half a minute between two tries at most. When
the server ends before that, the next start does it first. One thread does this at a time (`helpers/dbLog.js`): writing a log into its file waits for the disk, and that must never hold up the API. For the same
reason the events of a run go a few at a time. Only the nightly copies of `sid.db` keep a name longer: up to three days.

**What the sweep never does.** Once an hour it compares the lines with the files: a sudden end can leave a few that don't fit, and those go. Only the answer "no such file" counts as missing; after any other fault of the
disk that kind is left alone for an hour. When more than 20 and more than half of a kind don't fit at once, or there is nothing at all of it, nothing goes and the log says `Nothing was removed`: then the disk, the
folder or one of the databases is not what it was (an old copy of `sid.db` was put back, for example), and a person has to look.

## For the owner

`GET /api/admin/ml` (vault): what runs and waits, runs by model, place and end for 30 days, time at work, the most memory, the highest temperature, room taken. Counts and sizes
only. The view of the database in the settings doesn't open the tables of this section.

## Before this goes live

- nginx, for `api.siddharthfulia.com`: bodies of this section have to come through as they come in, and the events at once.
  ```
  location ~ ^/api/ml/runs/[^/]+/pieces/ { client_max_body_size 9m; proxy_request_buffering off; proxy_pass …; }
  location ~ ^/api/ml/runs/[^/]+/events$ { proxy_buffering off; proxy_read_timeout 1h; proxy_pass …; }
  location /api/ml/                      { client_max_body_size 9m; proxy_pass …; }
  ```
  `/api/gpu-worker/` needs 50 MB, as it has for the other work of the PC. Without the first rule everything works, but nginx writes each piece to the disk on its way.
- `data/ml/` is made at the first start. It is not in the nightly copies, and must not be put there.
- `RABBITMQ_URL` and `GPU_WORKER_TOKEN` as they are. `ml_queue` is made when the worker or the first run asks for it.

## Files

| | |
|---|---|
| `config.js`, `errors.js`, `index.js` | every number, the refusals, start and end |
| `who.js`, `account.js` | account or browser; taking a guest's work along, deleting and copying an account's |
| `schema.js`, `queries.js`, `private.js`, `store.js` | the tables and every question to them. Those of visitors have the owner in them |
| `large.js`, `../../helpers/dbLog.js`, `../../workers/dbLog.js` | the large files; the logs of the two databases, emptied by a thread |
| `pack.js`, `body.js`, `input.js`, `limits.js` | the bytes, reading them, every check of what was sent, counters |
| `thin.js`, `frames.js`, `curves.js`, `stream.js`, `pictures.js` | large results, what an event holds, the curves, the event stream, how long events stay |
| `models.js`, `plan.js`, `helper.js` | which models there are; what an order will cost, asked of the model in a short child process |
| `line.js`, `pace.js`, `job.js` | the two lines: who is next, how long it takes, and one run at work |
| `window.js`, `feed.js` | the pieces in memory, taking one in |
| `lane.js`, `child.js`, `../../workers/mlRun.js`, `mlWatch.js` | the server: one child, memory, time, stop |
| `card.js` | the graphics card: queue, beat, lost workers |
| `runs.js`, `datasets.js`, `sweep.js`, `owner.js` | |
| `shared/` | copies of `core`, `data` and `models/*` of the website, as far as the server needs them. `node scripts/copy-ml.mjs <website>` makes them, `--check` compares |

Only for tests, ignored on the live server: `ML_TEST_MODELS` (a folder with more models), `ML_GIVES_WAY=no` (usual priority for the child).

`npm run test:ml`. To try a page against it: `node tests/ml/serve.mjs --port 4213 [--card]` starts the whole API with an empty database in a folder of its own, without a broker; `--card` adds
a worker that pretends to be the PC.
