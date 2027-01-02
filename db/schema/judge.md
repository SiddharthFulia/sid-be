# Schema: running the programs of visitors (`/api/judge`)

Source: `services/judge/store.js`. A file of its own, `data/judge/judge.db`, which the API and the process `sid-be-judge`
both open. It is not in the nightly copies: everything of a visitor in it is gone after an hour, and what is deleted is overwritten
(`secure_delete`) and leaves the log beside the file within minutes (`helpers/dbLog.js`). `runs.owner` is empty when its visitor
deleted it: then only the address and the time are left of it, for the rest of the hour. The history of a visitor stands in `data/algo/algo.db` and belongs to `services/algo`.

Who goes back to an older `data/sid.db` puts `judge.db`, `judge.db-wal` and `judge.db-shm` aside too, while the API and
`sid-be-judge` are stopped: a press knows its account by number, and after going back a number can belong to somebody else.
Nothing is lost by it, the file is made anew at the start. The steps are in `services/dbCopies/index.js`.

| Table | One row per | Notes |
|---|---|---|
| `runs` | press | `owner` is `a:<account>` or `k:<hash of the key of a browser>`, `ip` a hash too. `status`: `queued` `running` `done` `failed`. `attempt`: how often it was begun and cut off. `turn`: how often it was begun at all, its events are numbered with it. `startedAt`: since when it has the place. A row that is `running` without it is only prepared, and still waits. `same`: hash of the program and its tests, the next one who asks the same gets this result. `told`: 1 when its time is counted, 2 when the history has it too |
| `orders` | press that isn't over, or that the history doesn't have yet | the program and its inputs. Goes as soon as nobody needs it |
| `results` | result | `body`: what the page gets, as the finished bytes, 112 KB at most. `brief`: the little of it that goes into the history. `runs.made` says whose result a press has, so the same program again adds no second row. For an hour |
| `pace` | language and kind | how long such a press took until now, for waiting times |
| `ended` | quarter of an hour and state | how many presses were `finished`, `failed` or `stopped` in it, for the owner's list of all lines. Only numbers, for three days. Two triggers on `runs` count: `runs_over` when one ends, `runs_same` when one gets the result of another at once |
| `judge` | always one | when the judge was here last, its slots, its languages, and why nothing runs |

Only the judge moves a press from `queued` to `running`, with one UPDATE that says what the row has to be (`claim`). Only who
has it can end it, so a judge that was thought dead can't write over the one that came after it. A trigger takes `orders` and
`results` along when the row of a press goes, a result only with the last press that has it.

The file has an upper size (`JUDGE_FILE_MB`, 200). The judge tidies it in steps of some ms (`tidy`): what is older than an hour,
above three quarters of that size the oldest results too, and then the free room goes back to the disk. Above the whole size
nothing new is taken. The API never writes the log beside the file into it, because it would have to wait for the disk.

Indexes: `(status, queuedAt)` for the line, `(finishedAt)` for what is old and for how long each address had the place lately, `(owner, status)` and `(ip, status)` for how many somebody has at once, and small
ones over the few rows that have something left to do (partial, `WHERE told < 2`, `WHERE again = 1`).
