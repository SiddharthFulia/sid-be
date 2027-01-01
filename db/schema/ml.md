# Schema: machine learning (`/api/ml`)

Source: `services/ml/schema.js`, every question in `services/ml/queries.js` and `private.js`.
In two places, because what belongs to a visitor has to be really gone when they delete it:

| File | What | In the nightly copies |
|---|---|---|
| `data/sid.db` | whose it is, names, settings, scores, sizes | yes, for up to three days |
| `data/ml/private.db` | recipes, names of columns, events, results | no |
| `data/ml/rows`, `inputs`, `keeps`, `states` | the numbers: one file each (`services/ml/large.js`) | no |

The tables are made with the first request after a good copy of the database
(`mayAddTables()` in `services/dbCopies`). Until then `/api/ml` says 503 and the rest runs. What was at work
before is taken up in that moment.

## data/sid.db

`owner` is `a:<account>` or `k:<hash of the key of a browser>`, in every table. Every question
a visitor can cause has it in its WHERE (`tests/ml/tables.test.mjs` holds them against that, and
against the indexes).

| Table | One row per | Notes |
|---|---|---|
| `ml_datasets` | saved data set | name, size, `endsAt` (moved on by every use) |
| `ml_runs` | run | settings as they really ran, place in the line (`lane`, `status`, `queuedAt`), whether the server chose the place (`auto`) and how often it changed it (`moves`), scores, the most memory, the highest temperature. `why`: why it is paused, and of a run that is done whether its time or its memory ended it early. `ipHash` only while it waits or works. `datasetId` goes with its data set (`ON DELETE CASCADE`) |
| `ml_models` | trained model | goes with its run |
| `ml_room` | owner with something in here | bytes and counts, kept by triggers so that no sum walks through a table. The row with owner `''` is everybody together |
| `ml_gone` | id whose numbers are to be cleared | written by the trigger of the delete, in the same step. New things stand here for ten minutes before they have their line |
| `ml_days` | day, model, place and end | counts, times, memory, temperature for the owner's page. Nobody's work, stays 400 days |
| `ml_places` | place that takes no new runs | `server` or `gpu`, since when, and the owner's note. No line: it is open |
| `ml_owner_log` | press of the owner | when, what (`stop`, `delete`, `on`, `off`), which kind, how many. No names, no ids. The last 1000 |

Indexes: `(owner, createdAt, id)` for lists in pages, `(owner, model, …)` and `(datasetId, …)` for the filters, and small ones
over the few runs that wait, work or pause (partial, `WHERE status IN …`).

For the owner's lists (`OWNERS` in `schema.js`), made once before the port opens so that nobody waits for them: runs by time, state, model,
place, size, duration and name; data sets and models by time, size and name, models also by model; `ml_room` by size, number of runs and kind of person.
All of them begin with the filter and end with `(value, id)`, the key of a page.

## data/ml/private.db

| Table | |
|---|---|
| `rows` | names and kinds of the columns of a data set, its recipe. Its pack as it was sent: the file `rows/<id>` |
| `inputs` | what a run was given besides its line: the head of numbers that came with the order (these are the file `inputs/<id>`), or what is known of its file. Dropped when the run is over |
| `events` | the events of a run, for streams that come back. Dropped 24 hours after its end, or when the visitor has three newer runs |
| `results` | result with curves. The trained model is the file `states/<id of the model>` |
| `keeps` | with which piece a run with a file goes on after a pause, and the name of the file in `keeps/` with what it has learned. Dropped at its end |

An id from here is never taken from a visitor: it comes from a line of `sid.db` that was found with its owner.

**If the process dies between the two files**, nothing is left that somebody can reach: for a delete the line goes first, for
something new it comes last. What is left without a line stands in `ml_gone` and is cleared by the next start or the
next sweep (every hour), which also looks for files and numbers without a line and lines without their file.

**Why `secure_delete` and not `VACUUM`.** A `VACUUM` writes the whole file anew, up to 768 MB, and nobody is answered
while it runs. `secure_delete` overwrites the pages with zeros in the moment of the delete, then a thread (`helpers/dbLog.js`)
writes the write-ahead log into the file and cuts it off, and gives the empty pages back to the disk a few at a time
(`auto_vacuum = INCREMENTAL`). A file is filled with zeros before it goes.
In a trial with 300 people of whom 150 deleted everything, none of their names, column names or numbers was found in the
file or the log afterwards. That is a trial and not a proof: as `player.md` explains, SQLite can leave a piece of a row in the
unused part of a page. Names of data sets and runs also stand in `sid.db`, where that and the nightly copies count.
