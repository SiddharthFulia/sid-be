# Schema: algorithms (`/api/algo`)

Source: `services/algo/file.js`, every question in `services/algo/sql.js` and `look.js`. A file of its own,
`data/algo/algo.db`, because it grows with every run while `sid.db` is copied whole every night. One thread writes it
(`write.js`), a second one takes its log into the file (`settle.js`), the API only reads.

| Table | One row per | Notes |
|---|---|---|
| `algo_people` | account or guest | `who`: `a:<account>` or `k:<hash of the key of a browser>`. `born`: when the account was made, so that a number that is used again after a restore isn't the same person. `seen`, `day`: days since 1970. `today`: runs on `day`. `runs`, `texts`, `bytes`: what is kept now |
| `algo_questions` | question | `stars`, `solved`: what everybody sees. `tried`, `done`: people with a run, and those of them who solved it |
| `algo_marks` | person and question | `star`, `solved`, `tried`: since when, NULL for never. `langs`: a bit for each language. `counted`: the day since which it stands in the number for everybody, or 0 |
| `algo_runs` | run | key `(person, at)`, so the history of one person lies together and a page is a few KB. Words are numbers (`words.js`). `code`, `error`: ids in `algo_texts`, NULL when they are no longer kept |
| `algo_texts` | different text of a person | packed (`pack.js`). The same code sent ten times is here once |
| `algo_judged` | run of our own judge | so that none is written twice, for 7 days |
| `algo_newest` | one of the newest 2,000 runs | where it stands, for the owner's list |
| `algo_days` | day and question | runs, accepted, and the stars and solved ones of that day that still stand. 400 days |
| `algo_counts` | day and word | languages, verdicts, people. 400 days |
| `algo_used` | day and hash of an address | the limits of a day, gone the next day |
| `algo_totals` | one row | how much there is, so that nothing large is counted |

Times are ms since 1970, days are days since 1970 in UTC.

**How long.** Accounts keep everything until they delete it, the newest 3,000 runs and 500 different texts (4 MB). Guests keep the
newest 500 runs and 100 texts (512 KB) until 90 days after their last visit. Trimming begins a fifth above these numbers.
**Stars and solved marks stay for good**, of guests too. A guest without either is forgotten after a year.

**Full.** When the file is over 2 GB (`ALGO_MOST_MB`), the codes and errors of who was away longest go: guests first, but nobody
who was here since yesterday, then accounts that were away for 90 days. Runs, stars and solved marks stay. When nobody is left
to take from, and also when the disk is low, new runs are kept without their texts.

**Copies.** `data/algo/copies/algo-<day>.db`, two of them, made by the hourly clean-up once a day: everything but runs and texts.
Each is a whole `algo.db`. To go back to one: stop the server, delete `algo.db`, `algo.db-wal` and `algo.db-shm`, put the copy there as `algo.db`, start.

**Deleting.** `secure_delete` overwrites rows, the log is emptied a quarter of a second later. What was deleted can stand in the copies for
up to two days: marks, never runs or codes. An account that is deleted goes here right after its step in `sid.db`; if
the process ends in between, the next start or the next hour does it.

**For the owner.** The Database tab shows six of the tables as views in words (`forOwner.js`). Who it was and what they wrote isn't in them,
and the other tables can't be asked for.
