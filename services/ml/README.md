# Machine learning: training on the server and on the graphics card (`/api/ml`)

People train a model on sample data or on their own, in the browser (nothing
here is asked then), on this server, or on the graphics card of the PC.

```
browser ── POST /api/ml/runs ──► API ── a line in SQLite, a place in the line
                                  │
          server ─────────────────┤ a child process for each run, lowest priority, 300 MB, the same model.js as the page
          graphics card ──────────┤ ml_queue ──► worker on the PC ──► /api/gpu-worker/ml-*
                                  ▼
browser ◄── SSE /runs/:id/events ── every event has a number, so a dropped stream goes on where it stopped
   ◄── SSE /live ── how full the places are and how the own runs stand, one stream for a tab
   └── PUT /runs/:id/pieces/:pass/:part ── a large file, piece by piece, when the run asks for it
```

Up to two runs at a time on the server and up to two on the card, the second one only while there is room (*Several at once*). Everybody else stands in a line, one for each of the two places, with
150 places each. Whoever doesn't mind where it happens orders with `where: 'auto'`.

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
| GET | `/live` | SSE: the same, and after that only what changes, with the own runs. See *The live state* |
| GET | `/mine` | → `{ runs, datasets, models, bytes, maxBytes, atWork, most: { runs, datasets, models } }`: how much there is of the visitor here. `atWork`: how many of the runs wait or train |
| DELETE | `/mine` | `{ sure: true }` → `{ deleted: { runs, datasets, models, bytes } }`: everything at once. Runs that train are ended first. Without `sure` 400 `VALIDATION`. What counts for the limits of the day stays counted |
| GET | `/sets` | → `{ items: [{ id, title, task, rows, features, classes, most: { server, gpu }, only? }] }`: the sample sets that can be made here. `rows`: how many there are usually, `most`: how many can be asked for. Real ones have as many as they have, whatever is asked. `only: 'gpu'`: no other place has it |
| POST | `/runs` | `NewRun` as JSON, or a pack (see below) → **202** `{ run }` |
| GET | `/runs?model=&dataset=&status=&after=&limit=` | → `{ items: [Run], next }`, newest first. `next` goes into `after`, null at the end. `limit` 1 to 50, usually 20 |
| GET | `/runs/compare?ids=a,b,c` | 2 to 6 ids → `{ runs: [Run + { result, curves }], differ: ['params.k', 'way', …] }` |
| GET | `/runs/:id` | → `{ run: Run + { result, curves } }` |
| GET | `/runs/:id/events?after=<seq>` | SSE, see below |
| POST | `/runs/:id/stop` | → `{ run }`. Waiting: ends at once. Running: the training ends at once and `run.stopping` is true; the scores and the model of what was learned so far come within five seconds (card: six), with `run.stopped` |
| POST | `/runs/:id/pause` | → `{ run }`. Only a run with a file: it gives back the slot or its place and keeps what it has learned |
| POST | `/runs/:id/resume` | `{ print? }` → `{ run }`: back into the line. With a file `print` must be the same as at the start, else 409 `OTHER_FILE` |
| POST | `/runs/:id/move` | `{ where }` → `{ run }`: to the line of the other place, for a run that waits or pauses. What it had learned begins anew there. The visitor chose, so `run.auto` is false from then on |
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
NewRun   { model, way?, params?, seed?, where: 'server' | 'gpu' | 'auto', name?, look?, passes?, request?, data }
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

Run      { id, name, model, way, params, seed, where: 'server' | 'gpu', auto, look,                     where: the place it has now. auto: it was ordered with 'auto' and may still move by itself
           status: 'queued' | 'feeding' | 'running' | 'paused' | 'done' | 'failed' | 'stopped',
           position, inLine, estimateMs,                         position 1 = next, 0 when it doesn't wait. inLine: how many wait there. estimateMs: until it begins, with the time the first piece of its file needs over its own line. null when nobody can say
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
           server: { on, running, slots, waiting, estimateMs, pace, closed },   estimateMs: how long a new run would wait now, null when nobody can say. running: how many are at work.
                                                                       slots: how many may be at work at the same time right now. closed: true when the owner switched the place off (`on` is false then)
           pace: { startMs, stepMs, mostMs, models: { slug: { stepMs, mostMs } } }      how long a run takes there: startMs + cost().ops × stepMs. Above mostMs it is refused (`Limits`).
                                                                       Both numbers from models[slug], when it is there: the models that two runs have shown
           gpu: { on, busy: null | 'ml' | 'other', waits: null | 'memory', running, slots, waiting, estimateMs, pace, closed, temperature, warm, memoryFree, memoryTotal, models: [slug] | null, seenAt },
           limits: { the numbers of the tables below that are yours } }    you is null without key and cookie. warm: it cools down and takes nothing right now.
                                                         waits: nobody new begins there, because the PC needs its memory for something else right now. Who is at work may go on
```

Ids are 22 random characters (128 bits). Nobody's rows are in an address, a log or an error.

**A large result is thinned**, here and on the PC by the same rule (`thin.js`): `rows.train` is null above 20,000 rows. Of the rows held back at most
`k = ceil(rows × width / 100000)`, width = 3 + the number of classes if there is `proba`, every k-th is kept, from the first: `held.every = k`, and
`held.predictions`, `held.proba`, `held.y` (their true answers) and `rows.test` have only those. `held.rows`, `held.confusion` and the scores are
of all. `seen` has its `confusion` and `rows` only. Numbers have 6 digits. What is still larger than 1 MB comes without `held.proba`.

### Where it trains: `where: 'auto'`

This server takes the place that is expected to be done first: the wait there, then the pieces of a file, then the training, by the pace of the two (`status.server.pace`, `status.gpu.pace`). A place that can't take the run doesn't
count: it is off or switched off, its line is full or longer than 6 hours, the time of the day is used up, it doesn't have the model, or the run is too large for it. When neither can, the refusal is that of the place that comes closer
to it. Whether the browser itself is the best place is decided by the page before it orders.

- `run.auto` is true. `run.where`, and `where` in `run.queued`, always tell the place of now.
- **It moves over by itself** while it waits and has learned nothing, when the other place would be done clearly sooner: by a third of the time that is left, and by 20 seconds at least. A place that is off or switched off is never done.
  A run whose pieces are being asked for already stays, unless its place is gone. A run that had begun stays, but for one without a file that the PC gave back (`why: 'room'`). No run moves more than twice, so nobody is sent to and fro. It keeps its turn: in the other line it stands where it would stand had it come there at once.
  The event is `run.queued` with `why: 'moved'`.
- `request` works as ever: the same order twice is one run, wherever it is by then.
- A server from before this answers `VALIDATION` with `field: 'where'`: then order again with `server` or `gpu`.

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
- **The window.** For a run that works at most 16 MB are kept or on their way, for each of the next three in line 8 MB (status `feeding`), for nobody else anything. They are in memory, never on the disk.
  A piece has its place before its first byte is read, and is thrown away when it was learned.
- **All pieces together** come in at 64 MB a second at most (`ML_PIECES_MB_PER_SECOND`), or they would take too much of the processor from the rest of the API. One that is too early waits before its first byte is read: for a run at work as long
  as it takes, which is well below a second, because these go first. For a run in the line up to a second, then `BUSY` with `retryAfterMs`. Each piece is looked through in a thread; if that breaks down it is
  `BUSY` too, and the page sends the same piece again. What the server itself keeps a piece waiting never makes a run late or its line slow, and `until` moves on by it.
- **The line** is fair: one run of everybody, then the second one of everybody. Who comes new stands before the second run of others. A run with a file gets the slot only when its next piece is here.
  A new key costs nothing, so the 21st run of one address counts as a second one and the 41st as a third: a school keeps its own order, and somebody from elsewhere doesn't stand behind all of it.
- **Time.** While others wait, a run with a file gives back the slot after 2 minutes (server) or 3 (card), at the next piece. What it has learned is kept, and it stands in the line again. That
  costs it nothing: it goes on with exactly the state it had.
- **A slow line.** Nearly every line is slower than the training. A slot that has waited 5 s for pieces in this turn, and longer than it worked, goes to somebody who is ready; the next times as soon as the window is empty. The run keeps its place at the
  front (`run.queued` with `why: 'late'` and its position) and goes on sending. It has the slot again as soon as its window is full, or at once when nobody else is ready. All of that together is one turn of
  2 minutes (card: 3): after that it stands in the line again like everybody.
- **Late.** When nothing of the next piece comes for 20 s, the slot goes to somebody else. In the line a piece that is on its way has 90 s. An empty slot waits 5 s for the first byte of the next one in line. The run goes back into the line, and the third time in a row it pauses (`why: 'late'`); one that never sent anything pauses the first time.
- **Away.** When nobody listens to the events of a run with a file for 10 s and it would be its turn, it pauses (`why: 'away'`). The page opens again, the visitor picks the same file, `resume`. `/live` doesn't count as listening: it can't ask for pieces.
  Whoever hasn't listened for a minute when the turn comes isn't asked for pieces first, so the next one begins without waiting for that.
- A paused run is kept for 3 days with all it has learned, then it ends with `LEFT`.
- A restart of the server: the run goes on from what was last kept (every 30 s, and at an orderly end at the last piece). Its pieces after that are asked for again. Whoever wants to restart can let the server rest first
  (`restMl()` in `index.js`): orders are still taken and nobody is ended, but nobody new begins, until the restart or `restMl(false)`.
  A restart costs nobody the turn. Everybody stands where they stood before: who was served last is read from the table. For the first 60 s a run from before it is neither late nor away while nothing of it comes.
  Whoever isn't back yet, or listens and can't send yet, is passed over and asked again a few seconds later. And no run with `where: 'auto'` leaves the card's line in the first 30 s only because the PC hasn't spoken yet.
- One run may work for 15 minutes in all on the server, 30 on the card, and its daily time counts as for any other. When the day's time is used up in the middle of it, it pauses (`why: 'time'`);
  when the card is off or does something else for 10 minutes, or the PC has no memory for it for 2 hours, too (`why: 'card'`).
- What all its pieces weigh is asked at the order already: more than is left for today is refused with `PIECES_USED` then, and not in the middle.

### What the child needs from `src/ml/core/stream.js` (owner STREAM)

`piecesFrom({ info, next })` and `runStream(model, source, { params, way, seed, passes, budget, resume, look: false })` as STREAM described them: `next({ pass, part })` → `{ X, y, n, from }` or null
when there is none now, then the run ends with `result.paused = { at: [pass, part], keep }` and goes on with `resume: { at, keep }`; `run.pause()` does the same from outside at the next
border of a piece. `passesOf(model, params, way)` tells how many passes there will be, with the one for the scores if there is one: the line has to know before the run begins.

## The live state: `GET /live`

One stream for a tab, in place of asking `/status` and `/runs` again and again. `text/event-stream`, read with `fetch` like the other one, with the same door and the same two ways to say who is asking; without key and cookie it
works too and tells no runs. The events have no `seq` and there is nothing to catch up: whoever comes back gets the state.

| type | fields | |
|---|---|---|
| `live.status` | `{ you?, server?, gpu?, limits? }` | the first one comes at once and is the whole `Status`. After that only the **fields** that changed, so lay them over those you have: `server = { ...server, ...e.server }`, the same for `gpu` and `you`. At most one a second. `limits` only comes with the first |
| `live.run` | `{ run }` or `{ id, gone: true }` | one of the visitor's own runs changed its place, state, step, name or end: the whole `Run`, as in lists (no `result`, no `curves`). When the stream opens one comes for each run that isn't over. At most one a second for each run, and a change after a quiet second comes at once |

- Runs that ended while nobody listened stand in `GET /runs`: ask for it once after each opening.
- A wait is told again when it changed by more than about a twentieth (5 s at least), not each time a second has passed.
- `: hb` every 15 s. Whoever reads nothing for 30 s is cut off. What a slow reader had no room for isn't kept: the next event has the state of then.
- The stream ends when the browser logs in, or when the account is gone or logged out (looked at every minute). Open it again with what is true then.
- One state is made for everybody, once a second at most, and only while somebody listens. Nobody's tab costs a question to the database by itself, only what changes for its visitor does.
- Listening is cheap, so an address may have 400 streams open (a school, an office) and a visitor 12. Above that 429 `RATE_MINUTE`.
- Everybody together have 192 streams at most (`ML_ALL_STREAMS`), and 96 of them for `/live` (`ML_ALL_TABS`): each takes two connections of nginx, of which there are 768 for the whole API. Above that 503 `BUSY` with
  `retryAfterMs`, 20 to 40 s. Ask again after that without a word to the visitor, and ask `/status` and `/runs` meanwhile. Whoever wants to
  follow a run of their own goes before the tabs: then a `/live` ends, first one of somebody without a run. Only when all places belong to runs the events of a run are refused, for 5 to 10 s. Until its page is back (and 30 s longer)
  that run is passed over in the line: it keeps its turn, and is neither late nor away. With more `worker_connections` both can go up: a quarter of them, and an eighth.
- A browser on HTTP/1.1 has six connections for a server. With this stream and that of a run open, four are left for pieces and questions together.

## Event stream

`text/event-stream`. Read it with `fetch` and a stream reader, because `EventSource` can't send the key. Each event is
`id: <seq>`, `event: <type>`, `data: { seq, type, at, … }`. `seq` rises by one. Lines with `: hb` are a heartbeat. The stream ends after a terminal
event. Come back with `?after=<last seq>` (or `Last-Event-ID`); nothing is missed. It also ends when the run goes to an account by a login: open it again.

| type | fields | |
|---|---|---|
| `run.queued` | `position`, `inLine`, `estimateMs`, `where`, `why: 'new' \| 'slice' \| 'late' \| 'restart' \| 'busy' \| 'room' \| 'resumed' \| 'moved'` | it stands in the line. `busy`: the server was too busy to begin, once more. `room`: the PC needs its memory for something else, the run keeps its turn and begins again when there is room. `estimateMs` is null while nobody can say: the place is off or switched off, the card does something else or cools down, a file is at work or stands before it and no file was ever here to tell how fast they come in, or it has a file itself, none was ever here, it would begin within 20 s and nothing of its next piece has come yet |
| `run.place` | `position`, `inLine`, `estimateMs` | **without `seq`**, only the newest counts: each time the place changes, or the wait by about a twentieth (5 s at least), and when the stream opens |
| `run.started` | `attempt`, `goesOn`, `rows`, `features` | `goesOn: false` with `attempt` > 1: it begins anew, clear what was drawn. `true`: it goes on after a pause |
| `run.feed` | the fields of `Feed` | **without `seq`**, only the newest counts. It comes when the stream opens, when `want` changes (also to nothing), and every 5 s while something is missing |
| `run.progress` | `phase`, `step`, `of`, `frames?` or `say?`, `eq?`, `put?`, `views?`, `points: [{ step, loss, … }]`, `pieces?: [[pass, part], …]`, `ms`, `memory`, `temperature?` | at most four a second, fewer later; a quick run that is watched can send up to 16 at once. The frame is the newest one, `points` has the values of all since the last event (thinned out when there are thousands), `views` everything that changed since then, `pieces` what was learned and let go since then. `frames`: see below |
| `run.paused` | `why: 'late' \| 'away' \| 'visitor' \| 'time' \| 'card'`, `until` | it needs `resume` |
| `run.log` | `lines: [{ at, what, … }]` | what happened, as facts, always as a list. See *The log of a run* |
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

### The log of a run

`run.log` is written down with the other events, so the whole log comes again after `?after=0`, as long as the run has its events. Facts and numbers, never a sentence: the page finds the words. Never a value, a name of a file or a
name of a column. A line has its own `at`, and the lines stand in order. A `what` or a field that isn't known yet is to be skipped. The browser's own engine gives the same lines.

| `what` | fields | when |
|---|---|---|
| `ordered` | `where`, `auto` | the order was taken. `where`: the place that was picked |
| `line` | `position`, `inLine` | it stands there. Again when the position changed, every 20 s at most |
| `moved` | `from`, `to` | into the other line |
| `slot` | `attempt` | its turn, from 1. Above 1 it begins anew or goes on, as `run.started.goesOn` says; the log goes on in either case |
| `loaded` | `rows`, `columns`, `bytes`, `ms` | the numbers are where the training is. `bytes`: as they are in memory there. Not for a file, which comes in pieces |
| `piece` | `pass`, `passes`, `part`, `parts`, `rows`, `bytes`, `ms`, `count?` | a piece was learned. `pass` and `part` count from 1. `bytes`: not zipped. `ms`: since the one before. Several within a second are one line: `count` of them, `part` of the last, the rest as sums |
| `phase` | `phase` | a phase that comes for the first time in this run (again when the run begins anew), with the id of the frames |
| `round` | `step`, `of`, `loss?`, `score?` | the first at once, then one a second at most and fewer in long runs, and always the last. `loss` and `score` are `loss` and `accuracy` of the points, when the model has them |
| `use` | `memory`, `temperature?`, `load?`, `speed?` | every 5 s. Bytes; °C and only on the card; percent, 100 is one whole core or the whole card; rows a second and only where they can be counted |
| `kept` | `bytes` | what it has learned was put aside: a restart goes on from here |
| `gave` | `why` | it gave its slot back. The words of `run.queued.why` and `run.paused.why` |
| `test` | `rows` | scored on so many rows it had not seen |
| `saved` | `bytes` | the trained model was written down |
| `end` | `status`, `ms`, `code?` | the last line, before `run.done`, `run.failed` or `run.stopped`. `ms`: time at work. `code`: one of *Codes*, or `time` or `memory` of a run that ended early with a result |

A stream that is read slowly misses nothing: what it has no room for now comes from what is written down, one event after the other. Of `run.place` and `run.feed` only the newest waits.
Whoever reads nothing for 30 seconds is cut off and goes on with `?after=`.

The last 3 runs of a visitor can be watched again for 24 hours. After that a finished run has only its `result` and `curves`, its stream is empty and ends at once.

## Limits

All in `config.js`, each can be changed with an environment variable, `GET /status` tells them.

| | guest | signed in | for everybody |
|---|---|---|---|
| runs started in a minute | 6 | 6 | 240 |
| runs in a day (UTC) | 60 | 120 | 5,000 |
| time at work in a day, server | 20 min | 40 min | 16 h |
| time at work in a day, card | 15 min | 30 min | 6 h in which it works, however many runs it has then |
| pieces in a day | 8 GB | 24 GB | 300 GB |
| new data in a day (data sets, numbers that come with an order) | 200 MB | 200 MB | |
| waiting, running or feeding at once | 2 | 3 | 150 places in each of the two lines |
| numbers that came with orders and wait on the disk | | | 1,280 MB, and never more than a quarter of what is free on the disk above its floor |
| paused at once | 2 | 5 | |
| room for data sets, runs and models | 40 MB | 120 MB | 768 MB, and never more than a quarter of what is free on the disk above its floor |
| data sets / runs / models kept | 10 / 60 / 20 | 60 / 400 / 100 | |
| kept after the last use | 14 days | 365 days | |
| pieces on their way | 4 a run | 4 a run | |
| requests in a minute, open streams | 300, 12 | 300, 12 | |

An address counts too, but it can be a school or an office with a hundred people behind it. So what it may do is wide, and only keeps one address from filling a line or using up everybody's day: 100 runs in line or at work at once,
120 runs and 200 orders (also refused ones) a minute, 1,000 runs, a quarter of everybody's time (4 h on the server, 90 min on the card, here the times of its runs added together), 75 GB of pieces and 1 GB of new data a day, 3,000 requests and 6,000 pieces a minute, 400 open streams.
A piece counts as a piece only. Runs that pause count for what may be paused, and a new run is refused (`TOO_MANY`) while that is full.

| | server | card |
|---|---|---|
| one run | 5 min, 15 with a file | 10 min, 30 with a file |
| memory | 200 MB planned (`cost().bytes` and the data), ended at 300 MB | 3 GB |
| expected to take at most, without a file | 4 min 15 s: the 5 min without the 45 s for the scores. Twice as long for a model that was not seen here twice | 100 min: ten times the 10 min, see below |
| steps of arithmetic, `cost().ops`: only an outer wall | 10¹² | 10¹⁴ |
| at work at the same time | 2 | 2 |
| how long the line may be when somebody comes | 6 hours, else `QUEUE_FULL` with `data.estimateMs` | the same |
| waits for its first start at most | 8 hours | 8 hours, and 10 min while the card does something else or is off |
| rows × features | 20,000,000 from sample sets | 200,000,000 |
| rows of a sample set | what the set allows (`sets[].rows.server`) and the model takes (`needs.rows[1]`, what a browser can carry) | what the set allows (`sets[].rows.gpu`, up to 10,000,000); t-SNE 50,000 |

### Several at once

Each place has slots, `ML_SERVER_SLOTS` (2) and `ML_GPU_SLOTS` (4). A slot is a process of its own with the limits above. There is one line for each place, and whoever's turn it is takes the slot that is free.
The first slot is always there. Each further one only takes a run

- on the server: with at least 2 GB of memory free, and while the API answers quickly (its event loop was late by 50 ms or more in less than one of a hundred moments of the last 10 seconds)
- on the card: as the PC says with its beat, four at most. What it fetches can be 40 MB, so at most two are on their way to it at the same time, and with more than two at work the windows of files are smaller. It needs 4 GB free for each run, at most 70 °C, and no pictures or videos in the making

When that ends nobody is thrown out: the run goes on, and that slot takes no new one. `status.server.slots` and `status.gpu.slots` are the number of now, and every wait is told with it.
The trainings have the lowest priority of the system, so however many there are, the API and everything else on the machine goes first.

### What a long line costs

- **A file**: nothing of it is here while it waits, only a line in the table and what the browser told of it (some KB). Only the next three in each line send ahead.
- **Numbers that came with the order** (a sample of a file is that too) lie on the disk until their run is over, up to 8 MB each. All of them together may have 1,280 MB, that is 160 of the largest, and never more than a quarter of
  what is free above the floor of 3 GB. Above that `DISK_FULL`. They don't take from the 768 MB for what people keep, but when those are full too an order is refused: its result would find no room.
- **Memory**: nothing that grows with the line but its rows, about 1 KB each.
- **Who comes at the same moment**: at most 12 large bodies are read at once, the others wait for their turn up to 50 s before the first byte is read, then `BUSY`. `BUSY` never says that something is wrong: ask again by yourself
  after `retryAfterMs`, and tell the visitor only when that went on for two minutes.
- A run that paused as `away` while it stood in the line keeps its turn: after `resume` it stands where it was. Waiting for hours isn't lost because a computer fell asleep.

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

**Memory, all together at the worst.** A training 300 MB, above that it is ended, and there can be two. Short work on somebody's table (what a recipe makes of it, the pack for the card) is one more process, one at a
time, ended at 200 MB: the largest table, 200,000 rows × 40 columns, needs 180. Up to 150 wait for it at most 50 s, then `BUSY`. The API itself had 338 MB at the most, measured on an ARM machine with 200 people who train, 200 who watch and pieces at
48 MB a second; quiet it has 156. A training had 205 MB there. So about 1.1 GB when everything is at its limit, and the second training only begins while 2 GB are free.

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
| 503 | `GPU_OFF` (`data: { server: true \| false }`: can the server take it instead?), `PLACE_OFF` (the owner switched it off; `data: { where }` = the other place when that can take it, else null), `QUEUE_FULL` (`retryAfterMs`: when a place gets free, about), `BUSY` (with `retryAfterMs`), `NOT_AVAILABLE` (the tables wait for a copy of the database) | |
| 507 | `FULL` (own room, or too many kept), `DISK_FULL` (everybody's room) | |
| 500 | `FAILED` | |

Codes of a run that failed: `MEMORY`, `TIMEOUT`, `BAD_NUMBERS` (the training ran away: NaN or infinite), `UNFIT`, `HOT`, `GPU_LOST`, `WAITED` (waited too long: 8 hours for a first start, 10 minutes for a card that is off or does something else, 2 hours for one whose PC only has no memory for it right now), `BUSY` (could not begin, twice),
`LEFT` (paused for 3 days), `INTERRUPTED`, `FAILED`. Each has its sentence in `error`.

## The worker of the graphics card (`/api/gpu-worker/ml-*`, owner GPU)

All with `Authorization: Bearer <GPU_WORKER_TOKEN>`, else 401. The line is here, not in the queue: `ml_queue` (durable, dead letters to `ml.dlx` → `ml_failed_queue`) only ever gets
the one run whose turn it is, `{ "runId": "…", "enqueuedAt": … }`, when the card has a slot for it. Prefetch as many as the PC has slots. Ack when the run is over or was given back; nack without requeue only
when the message itself can't be read. A message for which there is no slot after all can be acked and forgotten: the run is called again a minute later, or given by `/ml-next`.

One PC has one `workerId`, whatever number of processes it uses: the beat speaks for all of them, and up to two runs are out at the same `workerId`.

| | Path | |
|---|---|---|
| POST | `/ml-beat` | every 20 s, also without work, and at once when `slots` or `running` change: `{ workerId, temperature, memoryFree, memoryTotal, busy: null \| 'ml' \| 'other', waits?: 'memory', warm?: true, slots?, running?: [runId], models: [slug], sets?: [id] }` → `{ ok: true, knows: ['ROOM'] }`. `knows`: the codes of `/ml-failed` that an older server would take for an end. `waits: 'memory'`: nobody new is sent, as with `busy: 'other'`, but who waits keeps the turn for up to 2 hours instead of 10 minutes. `slots`: how many runs it can have at work right now, those that are at work counted too; 0 = no new one. Without it: 1. A run in `running` that was lost here takes one of them until the PC has read 410 `LOST` for it or its result has come: after that `slots` is to come without it. The card counts as on for 60 s after it. `{ workerId, off: true }` when the worker closes |
| GET | `/ml-next` | without the broker, when a slot is free: → `{ runId }` of the one whose turn it is, or `{ runId: null }` |
| GET | `/ml-job/:runId?workerId=` | takes the run and → its pack. 410 `OVER` when it was stopped, deleted, or isn't waiting: ack and forget it |
| GET | `/ml-piece/:runId/:pass/:part?workerId=` | a piece of a file. 200 with the pack and `X-Piece-Sum`, 204 after 10 s without one, and at once when the visitor has stopped the run (ask again: `stop: true` is in the answer to `/ml-progress`, and then the scores are still wanted), 409 `GIVE_BACK` (send `ml-keep` with `release`), 410 `OVER`. Asking for a piece says that all before it were learned |
| POST | `/ml-keep` | `{ runId, workerId, at: [pass, part], keep, release?, why?: 'ROOM' }` → `{ ok: true, stop }`. Every 30 s without `release`, so that a crash costs little. With `release: true` the slot is given back; with `why: 'ROOM'` as with that code of `/ml-failed`, unless the server asked for the slot itself. `at`: the next piece to learn, `keep` 24 MB at most. Above 2 MB in the binary form, see below |
| POST | `/ml-progress` | `{ runId, workerId, phase, step, of, frames? or say?, eq?, put?, views?, points: [{ step, … }], temperature, memory, log?, now? }` → `{ ok: true, stop: false, giveBack: false }`. At least every 10 s, at most four a second |
| POST | `/ml-complete` | `{ runId, workerId, result, state, ms, temperature, memory }` → `{ ok: true }`, also when it comes twice. 410 when the run is gone: what the PC has of it can be thrown away. Above 2 MB in the binary form. When only the network of the PC was away, the result still counts later: for a run without a file, with `attempt` from the head of the job, from the same `workerId`, and as long as the run wasn't begun again, moved, stopped or deleted. Until then `/ml-progress` answers 410 `LOST` instead of `OVER`: train on to the end, without more reports. While the PC names it in `running`, nobody gets it from the line. That also holds after it ended as `GPU_LOST` or `WAITED`, and after a restart of this server. Then `ms` counts as its time |
| POST | `/ml-failed` | `{ runId, workerId, code: 'MEMORY' \| 'HOT' \| 'TIMEOUT' \| 'BAD_NUMBERS' \| 'UNFIT' \| 'FAILED' \| 'BUSY' \| 'CLOSED' \| 'ROOM', message? }`. The visitor reads our sentence for the code; only with `UNFIT` they read `message`, which names no value of the data. `CLOSED`: the PC closes and nothing was wrong with the run. It goes back to its old turn in the line (`why: 'restart'`) and begins again, twice at most, then it ends as `GPU_LOST`. `ROOM`: the PC needs the memory for something else. The run goes back to its old turn (`why: 'room'`), no start is counted, one with a file goes on from what was kept, and until the next beat the card counts as `waits: 'memory'`. The tenth time a run ends as `BUSY`; one with a file rests (`why: 'card'`) when it came back ten times without anything new that was kept. `BUSY`: the PC was too full to begin it, and the worker has tried that often enough |
| POST | `/ml-stopped` | `{ runId, workerId }`, after `stop: true` when there is nothing to keep. Else `/ml-complete` with `result.stopped: 'user'`, within five seconds: after six the server ends the run without it |

- Head of the job's pack: `{ runId, attempt, model, way, params, seed, look, task, n, d, type: 'f32' | 'f64', y, classes, columns, target, budget: { ms, memory, temperature }, data: { kind, set?, make? } }`. `attempt`: which start of this run it is, counted from 1 and never anew, also when the run was paused, moved or had its turn (column `starts`). The worker sends it back with each word about the run, and one about an earlier start is 410 `OVER`. Without it everything is as before, but no late result counts, and a word that comes late is taken for one about the start at work.
  The server makes the numbers, also those of sample sets, so the PC needs no code of DATA. `budget.ms` is time at work, without cooling.
  Sample sets over 40 MB, and those that only the PC has (`sets` of its beat), come without numbers: `data: { kind: 'set', set: { id, rows, seed, noise }, make: true }`, n = rows, `noise` always a number.
- With a file: n and d of one pass, no numbers, `data: { kind: 'file', rows, parts, passes, stats, resume: { at, keep } | null }`. `giveBack: true` in the answer to a progress means the same as 409 `GIVE_BACK`.
- `stop: true` means that the visitor stopped it: end the training now, and send `/ml-complete` with what was learned. The server waits six seconds from the visitor's click, and the worker hears of it up to a second later.
- 410 `OVER`, from any of these, means that nobody wants anything of it any more: the run was deleted, has ended, or was taken from this worker because it was silent for 45 s (it goes back into the line then, as after `CLOSED`). End the job at once.
- `result`, `state`, `points` and `views` have the shapes of the browser: what core/worker.js posts and what `model.save()` of the same model gives, so that `model.load(state)` predicts in the page.
- `log`, in a progress and in the last report of a run (`/ml-complete`, `/ml-failed`, `/ml-stopped`, `/ml-keep`): `[{ at, what, … }]`, up to 50 lines as in *The log of a run*, `at` on the clock of the PC, and `now` the same clock when it was sent:
  the server puts them on its own. From the PC only what nobody else can know: `loaded`, `use` (every 5 s, `load` of the card in percent) and `test`. `piece`, `phase`, `round`, `slot`, `kept`, `gave`, `saved` and `end` are made here from what the PC
  sends anyway, for both places by the same rule; should they come too, they are dropped. Without any `use` from the PC the server writes its own from `memory` and `temperature`.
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

**With a million runs** (10,000 people, 333,000 models, 3 million events, 1.7 GB) each of the 98 questions of this section finds its lines through an index: `node tests/ml/million.mjs` asks them all and turns red when one walks through a
table. On a PC that was full with other work half of them took under 0.1 ms, the slowest of everyday use 3 ms, and changing everything of a person with a hundred runs at once 31 ms. That happens once, when an account is deleted.

## For the owner

All of it behind the vault, for the tab "Machine learning" in the settings. The owner sees names, sizes, models, times, states and whose something is: the name of an account, or
"Guest 1a2b3c" after the first signs of the hash of their key. **Never rows, names of columns, recipes, settings or results: there is no route for them, and `tests/ml/owner.test.mjs` holds that.**
The view of the database in the settings doesn't open the tables of this section either.

| | | |
|---|---|---|
| GET | `/admin/ml?days=30` | counts by model, place and end, time at work, the most memory, the highest temperature, room taken, `watching: { open, tabs, most, mostTabs, turnedAway }` (streams), `settings: [{ name, value, standard }]` (what the environment sets otherwise than `config.js`; the log says it too when the server begins) |
| GET | `/admin/ml/live` | events, see below. 20 pages at once, an hour each, then the page asks again |
| GET | `/admin/ml/runs` · `/datasets` · `/models` · `/people` | `{ items, next, total }`. `order=new·old·big·long` (people: `big·many`), `status where model person who`, `after=<next>`, `limit` up to 100. `total` is null where it would have to be counted |
| POST | `/admin/ml/search` | `{ kind, q, … }`: the same lists by the beginning of a name, in the body because web servers write down addresses. `{ kind, ids }`: how these stand now |
| POST | `/admin/ml/runs/:id/stop` | as the visitor's own button → `{ run }` |
| DELETE | `/admin/ml/runs·datasets·models/:id`, `/admin/ml/people/:no` | → `{ deleted: { runs, datasets, models, bytes } }`, everything that went with it. `people`: all of one visitor, their account stays |
| POST | `/admin/ml/delete` | `{ kind, ids }`, up to 200 → also `missing`: so many were gone already |
| POST | `/admin/ml/places/server·gpu` | `{ on, why }`. Off: new runs get 503 `PLACE_OFF` (`data.where`: the other place, if it is open), those at work go on, those in the line keep their place. It stays off after a restart. `why` is for the owner alone |
| GET | `/admin/ml/log` | the last 12 presses: when, what, how many. No names |

**Deleting** goes through the functions of the visitor's own buttons, with the person it belongs to: a run at work is ended first, the files are filled with zeros, the sums are right.

**Live.** `live.now` once a second: both places with their slots and who is at work with what, the card, the pieces a second, memory and room. `live.line` (who waits) and `live.failed` (the last 12 that
went wrong) only when they changed, and whole each time, so a page that missed some needs nothing but the next one. One picture is made for everybody who looks, and none while nobody does. It reads what
stands in memory and small indexes: 0.3 ms with a million runs in the table.

**Lists.** Every page goes down one index by key, never by offset, so the thousandth page is as fast as the first. A second filter has no index: its lines are looked at in steps of a few
milliseconds with a pause in between, at most 40,000 or 250 ms for one answer. Then the page is shorter than asked for, or empty, and `next` says where to go on. `node tests/ml/ownerMillion.mjs` measures
that with a million runs: a page takes 1 to 11 ms, with two filters up to 260 ms in pieces. New filter? Give it an index in `OWNERS` (`schema.js`) and a way in `ownerLists.js`.

**The indexes** are made once, before the port opens (`prepareMl()` in `server.js`), because making one holds up everybody. With 20,000 runs in a database of 355 MB that is 0.4 s, 0.3 s of it for one.
With a million runs that are there already it would be 18 s. A start that finds them makes nothing. Without a good copy of the database from the last day none are made: the owner's lists say 503 `NOT_READY` until a start that may, and visitors notice nothing.

## Before this goes live

- nginx, for `api.siddharthfulia.com`: bodies of this section have to come through as they come in, and the events at once.
  ```
  location ~ ^/api/ml/runs/[^/]+/pieces/ { client_max_body_size 9m; proxy_request_buffering off; proxy_pass …; }
  location ~ ^/api/ml/(live|runs/[^/]+/events)$ { proxy_buffering off; proxy_read_timeout 1h; proxy_pass …; }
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
| `place.js`, `slots.js` | where a run with `auto` goes, and when it moves over; how many may be at work on the server right now |
| `live.js`, `facts.js`, `mine.js` | the live state of everything for who listens; the log of a run; all that one visitor has |
| `window.js`, `feed.js` | the pieces in memory, taking one in |
| `lane.js`, `child.js`, `../../workers/mlRun.js`, `mlWatch.js` | the server: a child for each training, its memory, time and stop |
| `card.js` | the graphics card: queue, beat, lost workers |
| `runs.js`, `datasets.js`, `sweep.js` | |
| `owner.js`, `ownerLive.js`, `ownerLists.js`, `ownerPeople.js`, `ownerActs.js`, `ownerTables.js` | for the owner: counts, live, lists, whose it is, deleting and closing, the indexes and the log of presses |
| `shared/` | copies of `core`, `data` and `models/*` of the website, as far as the server needs them. `node scripts/copy-ml.mjs <website>` makes them, `--check` compares |

Only for tests, ignored on the live server: `ML_TEST_MODELS` (a folder with more models), `ML_GIVES_WAY=no` (usual priority for the child).

`npm run test:ml`. To try a page against it: `node tests/ml/serve.mjs --port 4213 [--card]` starts the whole API with an empty database in a folder of its own, without a broker; `--card` adds
a worker that pretends to be the PC.
