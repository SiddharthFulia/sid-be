# The queues

Whatever takes longer is ordered first and made later: by the PC with the graphics card, by the consumer, or by the
editor's worker. Everything in this folder is about one promise: **no order is worked on twice, none is lost, and where it
stands can be read in the database**, whatever the broker, the network or a restart does.

| file | |
|---|---|
| `lanes.js` | the lines, and how each job's own row is written |
| `table.js` | the tables `messages`, `message_lines`, `order_keys`, and what goes with a deleted job |
| `messages.js` | the rules: into the line, claim, sign of life, end, give back, time over, the owner's two buttons |
| `send.js` | to the broker, and again as long as it has not said that it has it |
| `log.js`, `story.js`, `mine.js` | what became of an order, for the one who ordered |
| `keys.js` | the same order of a visitor twice is one order |
| `view.js`, `others.js` | the owner's view, with the lines that keep their state in a table of their own |

## A message

One row in `messages` for each job, known by its line and the number of the job (`UNIQUE (queue, key)`). However often the
broker delivers it, it is the same row.

    queued -> processing -> finished | failed | stopped
    processing -> queued       given back, nobody has it any more, or nothing was heard for too long
    failed | stopped -> queued only by the owner's "again", or when it is ordered once more

The row of the message and the job's own row (`enhanced_images`, `jobs`, ...) change in one transaction. The pages read the
job's own row. Where the two differ, a version without this table was running in between, and the job's own row is believed.
A 3D model has up to 200 MB, so a thread writes its row, and the message follows a moment later (`settleLarge`).

**Claiming** is one `UPDATE` with the condition in it. Who has changed the row has the work, everybody else drops the
message. Each claim gets a number (`attempt`) that only goes up, and a time until when it is believed without a word.
`-progress` moves that time on, asking again does not.

**A result counts once**, and only from the attempt that stands in the row. That holds also when its time was over, as long
as nobody has begun anew. What comes too late or twice gets a 200 with `taken: false` and changes nothing.

**Sending.** The row is there before anything is sent, and `due` stands in it until the broker has confirmed. So it is sent
again after a broker that was away, after a process that ended in between, when its time is over, and when it waits for two
minutes while the broker's queue is empty at two looks. One message too many does no harm.

Some tables hold jobs of the API beside those for the PC (pictures of a hosted model, downloads from a service). Those get no
message and can't be claimed. What the PC sends for a job that is there and not ready is taken in any case.

Without these tables (`services/dbCopies` makes them only when there is a good copy) everything runs as before: orders are
sent, nobody claims, results are taken unless the job is finished.

## An order that is sent twice

A page makes a key for each press and sends the same one with each repeat: `Idempotency-Key`, 16 to 64 of `[A-Za-z0-9_-]`.
`data.orderKeys` in `GET /api/health` says that keys are kept. `orderKey` stands before the limit of a route, `place()` in the
controller makes the job and writes down its key in one transaction.

| the same key again | |
|---|---|
| for the same | the answer of the first time. It counts against no limit, and while the first is still taken in, it waits for it up to 20 s, then 409 `ORDER_BUSY` |
| for something else | 409 `ORDER_OTHER`. Compared are route, query and the JSON, of a form its size |
| after its job was deleted | 410 `ORDER_GONE`: the kept answer goes with the job |
| after a refusal, or after 24 hours | a new order |

A key belongs to whoever sent it: `X-Client-Key`, otherwise `X-Workspace-Key`, `X-Toolbox-Key`, the address. Somebody else with the
same key has an order of their own and hears nothing of the first. Kept are hashes of the two and the answer, no address and no key.
A new route that begins something: `orderKey` before its limit, `place()` around what makes the row, its address in
`services/apiCatalog/entry.js`, and if its job has a table of its own, a trigger in `table.js`.

## The PC

    POST /api/gpu-worker/claim      { queue, jobId, worker }           -> { claim: 'taken' | 'yours', attempt, until }
                                                                          { claim: 'drop', why: finished | failed | stopped | other }
                                                                          404 NO_JOB: it was deleted
    POST /api/gpu-worker/give-back  { queue, jobId, worker, attempt }  -> { back }

`queue` is the name here or at the broker. Results then name their `attempt`; `-progress` answers `over: true` when nobody
waits for the work any more. A worker that doesn't claim goes on as before: its results count as long as nobody has claimed
by name.

`yours` is the same attempt: the answer was lost, the line was cut, or the program ended in the middle and its message came back.
Only the last one counts, and the server knows it by a list without the order since the claim before: a program names an order from
before its first claim on, and one that has just begun says that it has nothing. After five such times the next claim costs an
attempt, so an order that ends its program each time is given up after 18 starts at the latest. The PC counts its own starts too
and gives up after three. A bad line costs nothing, however often a program asks.

`GET /gpu-worker/next-job?worker=&has=` claims by itself. `has` names every video the worker really has, separated by commas:
at work, or made and not sent yet. One that is its own by name and isn't among them is given once more, the same attempt: its
answer was lost, or the worker ended in the middle. The server believes this word. Whoever leaves out one it is working on, or
shares its name with another program, makes that video twice, and one result counts. When the worker has begun anew three times with it (the first
word of a program has `after: 0`), it costs an attempt, so that one which ends the worker each time doesn't stand before the others for hours. Others the
worker had fetched with it lose nothing and come first then. A lost answer costs nothing, however often, but every tenth time in a row another video goes
first. For a worker that sends no lists (below) both count alike. Without `has` nothing is given twice.

**A program that is gone.** `POST /gpu-worker/register` is the sign of life, every 10 to 25 seconds. With `{ worker, holds:
[{ queue, jobId }], after }` in it the program says what it still answers for: at work, waiting for the card, fetched ahead,
finished and not sent yet. `after` is `now` from the last answer it has read. An order at work goes back into the line under
the next attempt

- when two lists in a row don't name it, the first written after its last claim and the second after the answer to the first.
  Its program ended and came back. Without an attempt left it has failed. When the program has not begun anew and never named it,
  the answer of `next-job` was lost: then it costs no attempt, twenty times at most;
- when its program is silent for five minutes while somebody else is heard, and it gave such signs before. Without an attempt
  left it stays as it is until its time is over (`holdMs`, six hours).

Nothing happens while more messages lie ready at the broker than orders wait that were sent: then the message is there and
comes back by itself, and the program goes on with the same attempt. Nothing happens either while nobody at all is heard, the
PC is off or the way here is cut. The result of the old attempt counts until somebody has begun anew. A program without
`worker` in its sign keeps the six hours. The rules are in `programs.js`, in the memory of the API: after its start it counts
anew. What they can't see: a program that leaves out something it is working on makes that work twice, and one result counts.

## The consumer

`consumers/consumer.js` has one line to the broker at a time. Whatever breaks, the whole line is closed and the next one
opened. What goes wrong is tried again after 1, 2, 4 ... 60 seconds, its place stays taken meanwhile; after eight tries, when
nobody understands it, or when it finds no end (`mostMs`) it goes into the queue of its failures with the reason.

## Several at a time

| work | at once | why |
|---|---|---|
| answers of the agents | 3, `SWARM_CONCURRENCY` | they wait for other services. The server would carry more, the free allowance of the models would not |
| checks of the queue | 2, `QUEUE_PLACES_KEEPALIVE` | they wait for the API |
| films computed anew, videos that are cut | 2, `FILMS_AT_ONCE` | work for the processor, and the server has two cores (`services/ffmpeg/turn.js`) |
| jobs for the PC | the PC decides | it knows what its card can hold |

A free place goes to whoever has the fewest at work, then to who waits longest. So nobody gets a second place while somebody
else waits for a first. `node tests/queues/measure.mjs` shows how quick the API stays with any of these numbers.

## The log of an order

    GET /api/orders/:queue/:job/log?since=   -> { state, lines: [{ n, at, step, say, before?, part? }], end }

With `Accept: text/event-stream` the same as it happens. Lines come from number `since` on, with it, because the last one may
have gone on. Steps: received, line, taken, work, again, finished, failed, stopped. Only for the browser that ordered (the
same key as with the order) and for the owner; everybody else hears the same as for an order that never was. What a worker
says is cleaned of files, computers, keys and addresses. At most 200 lines, gone with the job.

## The owner

`/api/admin/queues/lines`, `/messages`, `/messages/:id`, `/live`, `again` and `out` for one message, and `lines/:queue/empty`:
see the top of `controllers/admin/queues.js`. Emptying takes every order that waits out of the line in one step, and then the
messages out of the broker. What is at work goes on. What is ordered between the two is sent afterwards.

The lines of the agent chat, the editor, the tools and machine learning have a state, a claim and an attempt in tables of their
own. They are shown there too (`own: true`) and are not written down twice.

So are the programs of visitors (`program`, `services/judge/ownerLine.js`), from a file of their own: state, times, language and
which question. Never the program, its output, its tests or whose it is. Their rows stay for an hour (`keptMs`), and how many
ended on a day is counted beside them. They stand `apart`: without `queue` the list leaves them out, or there would be nothing else in it.

## Settings (env)

| | |
|---|---|
| `ORDERS_AGAIN_MS` | 15000. So long a message may be on its way before it is sent once more |
| `ORDER_WAIT_MS` | 20000. So long a repeat waits for the first |
| `QUEUE_LOST_MS`, `QUEUE_LOOK_MS` | 120000 and 60000. After that a queue that is empty while messages wait is filled again |
| `QUEUE_SILENT_MS` | 300000. So long a program of the PC may be silent before its orders go back into the line |
| `SWARM_CONCURRENCY`, `QUEUE_PLACES_KEEPALIVE`, `FILMS_AT_ONCE` | 3, 2 and 2, see "Several at a time" |
| `FILMS_QUIET_MS` | 300000. So long ffmpeg may come no further before it is ended |

Tests: `node --test "tests/queues/*.test.mjs"`, with a made-up broker. `RABBITMQ_REAL` takes a real one.
