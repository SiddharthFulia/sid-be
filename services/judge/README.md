# Running the programs of visitors

Somebody presses Run or Submit on `/algorithms`. The order goes into a line, a process of its own (`sid-be-judge`)
works it off in a closed room, and the page hears every test as it comes. The page gets a result nobody can send by
themselves: the tests, the hidden ones too, are made on this server from the same files as on the website.

## The four addresses

All of them have the door of `/api/player` (`services/player/door.js`): the page's own origin, and for everything that
changes something `X-Player: 1` and JSON. Guests send `X-Client-Key`, accounts have their cookie. A refusal is
`{ status: false, code, message, field? }`, and `message` is a sentence for the visitor.

### `GET /api/judge/languages`

    { ready, languages: [{ id, name, ready, versions: [{ id, name, standard?, default }] }],
      queue: { waiting, running, slots },
      limits: { codeBytes, ownTests, ownBytes, perMinute, atOnce } }

`versions` has only those that are set up. `ready: false` means that nothing runs at the moment.

### `POST /api/judge/runs` → 202 `{ id, position, estimateMs }`

With the tests of a problem:

    { lang, version?, code, slug, kind: 'run' | 'submit', state?,
      only?: [names], own?: [inputs], open?: true }

- `state` is `stateOf(problem, lang)` of `shared/code/state.js`: a short number for what is judged, which the page counts for the question it
  shows. A page can be days old, and the website and this server are never renewed in the same second. With another number here,
  or without this question, the answer is `QUESTION`, and the page runs the tests by itself or asks its visitor to load it again.
  Without `state` nothing is compared.
- `run` has the samples of the task and the visitor's `own` inputs. `only` takes some tests by name instead, hidden ones too. Such a run doesn't go into the history.
- `submit` has all tests, and takes neither `only` nor `own`.
- `open` shows hidden tests with their input, answer and output.

With inputs of one's own, for a whole program that reads stdin:

    { lang, version?, code, tests: [{ input }], time?, memory? }       time in ms, memory in MB

In Java the class may have any name and the file may name a package. What is said about the file always calls it `Main.java`.

`position` is 1 for the next one, 0 when the result was there already. `estimateMs` is the time until it begins, from what
presses like this one took until now, and with what probably still comes and goes before it: as much as came in the last minute.
The stream tells every change of both.

| code | status | when |
| --- | --- | --- |
| `VALIDATION` | 400 | `field` says what |
| `CLIENT_KEY` | 400 | neither a key nor a login |
| `QUESTION` | 409 | the page has another version of this question, or this server doesn't have it. Nothing was counted |
| `AT_ONCE`, `RATE_MINUTE` | 429 | with `retryAfterMs` |
| `FULL` | 503 | the line is too long |
| `NOT_READY` | 503 | the judge or its room is not there, or nothing can be written down right now |

### `GET /api/judge/runs/:id/events` (`text/event-stream`)

| event | id | data |
| --- | --- | --- |
| `queued` | none | `{ position, estimateMs, again? }` |
| `compiling` | T001 | `{ total, again? }` |
| `test` | T002 + n | `{ n, name, group, status, ms, memory, limit, … }` |
| `done` | T999 | the result |
| `failed` | T999 | `{ code, message }`, our trouble or an input that doesn't fit: `BROKEN`, `WAITED`, `LEFT`, `AWAY`, `INPUT`, and `QUESTION` when this server got new questions while it waited |
| `saved` | none | `{ id }` in the history of the visitor, `null` when it couldn't be kept |

T is the turn. `again: true`, at either of them: it was cut off and begins anew, so forget the tests told so far. `?after=<id>`
gives only what is newer, without it everything comes again. Of a run that is over only its end is told, because `done` has all
tests in it. The stream ends after `saved`, or after `done` or `failed` when nothing goes into the history. Results are kept
for an hour, and less when very many come.

### `DELETE /api/judge/runs/:id`

Stops it. The stream ends with `done`, `verdict: 'stopped'`.

## The result

    { kind: 'run' | 'submit' | 'program', slug, lang, version, verdict, passed, total, ms, memory, compileMs, took, stopped,
      same?, error?, line?, why?, ours?, short?,
      tests: [{ name, group: 'sample' | 'hidden' | 'own', status, ms, memory, limit,
                got?, want?, gotCut?, wantCut?, output?, stderr?, changed?, breaks?, fault?, short? }] }

- `verdict`: `accepted` `wrong` `time` `memory` `error` `compile` `output` `stopped`, and `unknown` when nobody can say what is right.
- `status`: `right` `wrong` `slow` `memory` `error` `loud` `skipped` `unknown`.
- `ms` is the time of the solution itself, without starting, reading and comparing. Of a whole program it is the processor's
  time of all of it, the start of its language too. `memory` is in bytes.
- `ms` is null when nothing of it ran, like with a function that isn't there. `got: null` is an answer too: the function gave nothing back.
- `got` and `want` are values. What is longer than 2,000 letters comes as `gotCut`, `wantCut`: `{ text, long }`.
- **A result is small by rule** (`short.js`): what all tests printed and answered has 64 KB together, as JSON. The first test
  that isn't right has up to 16 KB of it, each other one 3 KB. What is no letter is one sign. A test that lost something says
  `short: true`.
- `why` of a program that doesn't compile: `time` `memory` `output`, when that ended the compiler.
- `fault`: `{ fault, text?, line?, code?, signal? }`. `fault` is `deep` `memory` `error` `unread` `missing` `loud` from the program,
  or `slow` (it came to its end, `ms` says when), `cut` (we ended it, so its `ms` says nothing), `idle` (it had its input and did
  nothing for two seconds), `ended` (it went away in the middle), `whole` (all tests together took too long).
- A test that is less than half over its time is done a second time, and the better time counts.
- A submit ends with the first test that is too slow, too large, too loud or has no answer, a run with the first one that is
  too slow. The rest is `skipped`.
- When nothing runs here the page runs JavaScript and Python in the browser, with the same verdicts and words. There lists,
  objects, texts, maps and sets are held only by the browser's own limit and by the clock; typed arrays and buffers end at 1 GB
  for each call, Python at 384 MB.

## How it is built

    API                                            sid-be-judge
    controllers/judge   the addresses              workers/judge.js       the process, its start (the rest: judgeWork.js)
    line.js             the line, the listeners    work.js                who is next, slots, beginning and ending
    input.js            what an order may be       press.js               one press, from the code to the result
    limits.js  who.js                              maker.js               a thread per slot: workers/judgeMaker.js
    turns.js            one after the other        answers.js, built.js   what is right, what was compiled
    ask.js              for other parts of sid-be  java.js                the class of a whole program in Java
             order.js  store.js  events.js         room.js, languages.js  the closed room
             wire.js   broker.js                   shared/                the problems, copied from the website
             questions.js                          which of them are here, and in which version
             ownerLine.js                          what the owner's list of all lines shows of them

- **What is true stands in `data/judge/judge.db`**, which both processes open: who waits, who works on what, and the results of
  the last hour. A message in RabbitMQ (`code_runs`) carries only the id and wakes the judge. A short way between the two
  processes (`wire.js`) carries what is live. Either may be away: then it takes a second longer and nothing is lost.
- **When the disk is full** the judge tries to write only every 30 s (`FULL_MS`), and nobody new begins until that works. What
  is at work goes on; a result that could not be written down is made once more.
- **Fair:** first one press of everybody, then the second one of everybody (`order.js`). In the same round a quick one goes
  before a slow one that came up to eight times the difference earlier, so a place can also go back by one. Somebody who waits
  for two minutes isn't overtaken by new people any more. One address never has two turns in a row while somebody else waits.
  A turn can be half a second or a minute, so the time counts as well: for each 30 seconds an address had the place in the last
  ten minutes, its next presses stand one round further back. Who is alone notices nothing of that.
- **The API only passes bytes on.** The judge makes the text of every event and every result once, and the API neither reads
  nor builds it again. The same program with the same tests gets the same row of the file. The judge deletes what is old, in
  steps of some ms. Between two requests of this section everybody else has their turn, and whoever
  reads doesn't stand behind those who press (`turns.js`). Too many requests of one address are refused from memory, before
  their body is read (`countCall`, `limits.js`).
- **The examples of the lessons and the agent chat** (`services/codeRun`, `services/swarm/tools/code.js`) ask with `ask.js`, a whole
  program at a time. They stand in the same line, run in the same room and have the same limits. A lesson counts for its address, a
  chat for whoever wrote the message, and all chats together never have more than two places. Whoever can't get a result in
  time isn't let in, and nothing stays in the line when they leave.
- **Nobody has a limit for the day**, with an account or without one. What is limited is one program (time, memory, print), how
  many presses of somebody are in the line and how many come in a minute. Somebody with slow programs all day keeps nobody
  waiting for longer than the press at work, because their next ones stand behind everybody else's (a test in
  `order.test.mjs` plays six hours of it). A program that does nothing for two seconds is ended, and its press with it.
- **One press at a time** on two or three cores, two from four cores on (`JUDGE_SLOTS`). Two at once on two cores are both ready
  later, and the times they show jump. A second slot is used only while there is memory, nothing else needs the processor,
  and the API isn't late. With one, the room of the next press is opened while the one before still runs.
  Until then it only waits, and it gives way to somebody who stands before it by now.
  The judge and everything it starts have the lowest priority.
- **What the compiler made** for a Run can start again for the Submit of the same program (`built.js`, `JUDGE_KEEP_BUILT=0`
  turns it off). Only for the same visitor, 20 minutes, 64 MB together, in the memory of the judge and nowhere else. `compileMs` is
  `null` then. Whoever deletes what they have here deletes that too.
- **The judge ends at any time.** What was at work comes again with its old place, at most three times. So does a press whose end
  could not be written down, because the file was out of reach for a while. On a deploy it gets
  eight seconds to finish, and from the button in the settings up to two minutes, in which nothing new begins (`part.js`).
- **No room, no program.** When a wall of the room is missing nothing runs, and the page says so.
- **Nothing of a visitor** is in a log. A program is deleted as soon as the history has it, everything else after an hour.
  With an account everything of it goes at once, also what waits or runs (`account.js`, asked by `services/player`), and with
  `forgetVisitor(owner)` what a browser has here. `forgetRun(owner, name)` takes one run that was deleted from the history.
  Only the time a program had the place stays for the hour, at its address and without a name. The log beside the file is emptied too.

## The problems

`shared/` comes from the website, and nobody changes it here. Two things are in it:

| | folders | who looks at it |
|---|---|---|
| **data**, new at every release | `shared/problems`, `shared/list.json`, `shared/shared.json` | the script |
| **code**: languages, what stands around a solution, how answers are compared, limits | `shared/code`, `shared/run`, `shared/scene` | somebody, before it goes live, like everything else in `services/judge` |

    node scripts/copy-algo.mjs <folder of the website>            the questions, and proves that each has the same tests
    node scripts/copy-algo.mjs <folder of the website> --code     the code too, when that has changed
    node scripts/copy-algo.mjs <folder of the website> --check    only compares. Right before a release

Without `--code` nothing is copied when the code is another one. A question is never only data: it makes its inputs by itself, and
our own solution in it gives the right answers. Both run in the judge and not in a room, because they are ours. So the script
refuses a question that imports something or reaches for anything of Node.

The state doesn't see what a function makes. Who changes the `make` of a hidden test, and not its name or size, gives an old page
another input beside the right answer, when somebody opens that test. So it gets another name or size too.

## Settings

Every number stands in `config.js` and can be changed with an environment variable named there (`JUDGE_…`).

## Tests

`npm run test:judge`. They need no Linux: `tests/judge/room.mjs` stands in for the room and runs JavaScript and Python of the
computer. What the walls hold is tested in `tests/judge/room/`.
