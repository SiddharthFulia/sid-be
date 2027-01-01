# Queues

Where every order for the PC stands, what was said about it, and the keys of orders. The rules are in
`services/queues/README.md`, the tables in `services/queues/table.js`.

## messages

One row for each message, known by its line and the number of its job. Times are milliseconds.

| column | |
|---|---|
| id | never used twice |
| queue, key | name of the line (`services/queues/lanes.js`) and number of the job, unique together |
| state | queued, processing, finished, failed, stopped |
| attempt | one more each time somebody begins, never less |
| most | after this attempt it is given up |
| open | 1 as long as the last attempt has not said how it ended |
| worker | who has it, if it gave a name |
| queued_at, started_at, finished_at | |
| until | so long whoever works on it is believed without a word |
| due | when it has to be sent. Empty: the broker has it |
| error | what went wrong, for the owner |
| body | what is sent, as JSON |

Cleared 14 days after its end.

## message_lines

What became of an order, at most 200 lines each: `message` (id above), `n` (counts up), `at`, `step`, `say`, `part` (0 to 1).
Gone with the job, by trigger.

## order_keys

What an `Idempotency-Key` has made, so that the same order sent twice is one. `id` is a hash of the person and the key,
`content` a hash of what was ordered; neither of them stands there. `answer` is emptied when the job is deleted.

## Triggers

`gone_*`: a job can be deleted in many places (its visitor, the vault, the hourly sweeper, with its chat). Its message, its
log and the kept answer go in the same step. Of a finished message the bare row stays, without words, for the counts of the day.
