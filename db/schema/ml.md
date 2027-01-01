# Schema: machine learning (`/api/ml`)

Source: `services/ml/schema.js`, every question in `services/ml/queries.js` and `private.js`.
Two files, because what belongs to a visitor has to be really gone when they delete it:

| File | What | In the nightly copies |
|---|---|---|
| `data/sid.db` | whose it is, names, settings, scores, sizes | yes, for up to three days |
| `data/ml/private.db` | the numbers: rows, events, results, trained models | no |

The tables are made with the first request after a good copy of the database
(`mayAddTables()` in `services/dbCopies`). Until then `/api/ml` says 503 and the rest runs.

## data/sid.db

`owner` is `a:<account>` or `k:<hash of the key of a browser>`, in every table. Every question
a visitor can cause has it in its WHERE (`tests/ml/tables.test.mjs` holds them against that, and
against the indexes).

| Table | One row per | Notes |
|---|---|---|
| `ml_datasets` | saved data set | name, size, `endsAt` (moved on by every use) |
| `ml_runs` | run | settings as they really ran, place in the line (`lane`, `status`, `queuedAt`), scores, the most memory, the highest temperature. `ipHash` only while it waits or works. `datasetId` goes with its data set (`ON DELETE CASCADE`) |
| `ml_models` | trained model | goes with its run |
| `ml_room` | owner with something in here | bytes and counts, kept by triggers so that no sum walks through a table. The row with owner `''` is everybody together |
| `ml_gone` | id whose numbers are to be cleared | written by the trigger of the delete, in the same step. New things stand here for ten minutes before they have their line |
| `ml_days` | day, model, place and end | counts, times, memory, temperature for the owner's page. Nobody's work, stays 400 days |

Indexes: `(owner, createdAt, id)` for lists in pages, `(owner, model, …)` and `(datasetId, …)` for the filters, and small ones
over the few runs that wait, work or pause (partial, `WHERE status IN …`).

## data/ml/private.db

| Table | |
|---|---|
| `rows` | the pack of a data set as it was sent, its recipe |
| `inputs` | what a run was given when the numbers came with the order, or what is known of its file. Dropped when the run is over |
| `events` | the events of a run, for streams that come back. Dropped 24 hours after its end, or when the visitor has three newer runs |
| `results`, `states` | result with curves, trained model |
| `keeps` | what a run with a file goes on with after a pause. Dropped at its end |

An id from here is never taken from a visitor: it comes from a line of `sid.db` that was found with its owner.

**If the process dies between the two files**, nothing is left that somebody can reach: for a delete the line goes first, for
something new it comes last. What is left without a line stands in `ml_gone` and is cleared by the next start or the
next sweep (every hour), which also looks for numbers without a line and lines without numbers.

**Why `secure_delete` and not `VACUUM`.** A `VACUUM` writes the whole file anew, up to 768 MB, and nobody is answered
while it runs. `secure_delete` overwrites the pages with zeros in the moment of the delete, then the write-ahead log is
written into the file and cut off, and the empty pages go back to the disk a few at a time (`auto_vacuum = INCREMENTAL`).
In a trial with 300 people of whom 150 deleted everything, none of their names, column names or numbers was found in the
file or the log afterwards. That is a trial and not a proof: as `player.md` explains, SQLite can leave a piece of a row in the
unused part of a page. Names of data sets and runs also stand in `sid.db`, where that and the nightly copies count.
