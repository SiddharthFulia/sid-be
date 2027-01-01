# Algorithms: stars, solved questions and runs (`/api/algo`)

What people star, try and solve under `/algorithms`, for accounts and for guests. Code runs in `services/judge` or in
the browser; here stands what came out.

| File | |
|---|---|
| `config.js` | every number: limits, how long what is kept |
| `words.js`, `list.js` | verdicts, languages, levels; which questions there are (`services/judge/shared/list.json`) |
| `file.js`, `sql.js` | the tables, and every question to them |
| `deeds.js` | everything that changes them |
| `store.js` | for the API: writes through a thread, reads, and the numbers for everybody in memory |
| `write.js`, `settle.js` | the thread that writes, and the one that takes the log into the file |
| `who.js`, `mine.js` | who is asking, and what they see of their own |
| `fromJudge.js` | how a run of our own judge gets in |
| `look.js`, `owner.js`, `forOwner.js` | what the owner sees |
| `account.js`, `index.js` | when an account goes; start, end and the clean-up of every hour |

The tables are described in `db/schema/algo.md`, the tests are `tests/algo`.

## Who

The same as for `/api/ml`: the cookie of an account, or the header `X-Client-Key` of a browser. A question with both takes
what the browser did as a guest into the account: one person, one star. Every request needs an `Origin` of the site, every
change also `X-Player: 1`, `Content-Type: application/json` and a body (`{}`).

Answers are `{ status: true, message, data }`, refusals `{ status: false, code, message, retryAfterMs? }`:

| | |
|---|---|
| 400 | `CLIENT_KEY` no key and no account · `VALIDATION` (with `field`) |
| 404 | `NO_QUESTION` · `NOT_FOUND`, also for a run of somebody else |
| 413 | `TOO_LARGE` |
| 429 | `RATE_MINUTE` · `RATE_DAY`, both with `retryAfterMs` |
| 503 | `BUSY` come again in a moment · `NOT_AVAILABLE` the tables can't be opened, the rest of the site runs |

Times are ms since 1970. Verdicts: `accepted`, `wrong-answer`, `time-limit`, `memory-limit`, `runtime-error`,
`compile-error`, `output-limit`. Levels: `easy`, `medium`, `hard`, `very-hard`. An id is only an id for its own person.

## Addresses

| | |
|---|---|
| `GET /counts` | `{ stars: { slug: n }, solved: { slug: n } }`, only what is above 0. From memory, with an ETag |
| `PUT`, `DELETE /stars/:slug` | `{ starred, count }`. Twice is no fault |
| `GET /mine` | `{ stars: [{ slug, at }], solved: [{ slug, at, lang, langs, ms }], tried: [{ slug, at, runs }] }`. `solved.at` is the first time, `lang` and `ms` are of the last right submit, null for brought ones. `tried`: with runs, not solved |
| `PUT /mine/solved` `{ solved: [{ slug, at }] }` | the same answer as `GET /mine`. For marks from before: not in the number for everybody, an earlier one stays, unknown questions are left out |
| `GET /mine/days?weeks=16&offset=330` | `{ days: [{ day: 'YYYY-MM-DD', runs, accepted }] }`, only days with something. `offset`: minutes east of UTC |
| `POST /runs` `{ slug, kind: 'run' or 'submit', lang, version?, verdict, passed, total, ms, memory, failed: { name, group } or null, error, code }` | 201 `{ id, solved }`. Only for what the browser has checked itself |
| `GET /runs?slug&verdict&lang&level&section&after&limit` | `{ runs: [run], next, total }`, the newest first, 30 each. Filters take several words with commas, `next` is the next `after` |
| `GET /runs/:id` | `{ run }` with `code` and `error`, null when they are no longer kept |
| `DELETE /runs/:id` | `{ deleted: true }`. A solved question stays solved |
| `DELETE /mine` `{ sure: true, what?: ['runs', 'solved', 'stars'] }` | `{ deleted: { runs, solved, stars } }` |

A run: `{ id, slug, kind, lang, version, verdict, passed, total, ms, memory, failed: { name, group } or null, hasError, hasCode,
by: 'judge' or 'browser', at }`. `ms` is the time in ms, `memory` is in bytes. `hasCode: false`: the code is no longer kept.

For the owner (vault): `GET /api/admin/algo?days=30`, `/questions?days=`, `/runs?before&limit&verdict&lang&slug&by`,
`/tables?sizes=yes`.

## Rules that hold

- **What was answered is on the disk** (`synchronous = FULL`), also when the process is killed a moment later.
- **The API never waits for the disk.** What comes while a step is being written goes together into the next one.
- **Every number changes in the same step as what it counts.** `tests/algo/stand.mjs` counts everything anew
  (`wrongNumbers()`), after a thousand things in any order as well.
- **"Solved by" counts a person once, and only what our own judge has checked.** From one address ten new people a day
  count for a question, and ten new stars.
- **Nothing of anybody in a log or in the owner's lists:** no code, no error, no name, no key. A fault is logged with its code.
- **Deleted is deleted:** it is overwritten in the file and gone from its log a moment later. Who deletes their runs is also
  forgotten by `services/judge` (`forgetVisitor`), first there and then here, so that no run comes in behind the deletion. For
  a single run it is `forgetRun`.
- **Who has a star or a run has used their account.** When every place is taken, `services/player` asks before it gives one
  away. Until the file is open nobody can say: then nobody goes, and who wants a place waits (`whenRead()`).
- **Tidying holds nobody up:** it goes in steps of about 40 ms, and at least half of the time belongs to who writes.

## For `services/judge`

`keep({ runId, owner, ip, slug, kind, lang, version, result, code })` in `fromJudge.js` gives `{ id }` when the run is on
the disk, and for the same `runId` the same id again. `{ id: null }`: the question or the account doesn't exist. It only throws
`BUSY` or `FAILED`; then it has to be called again.
