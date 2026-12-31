# Schema: accounts of players

Source: `services/player/store.js` (`services/player/owner.js` for Settings).
Somebody who plays can make an account with an ID and a password, so that their
progress is there on another device too. Nobody has to. There is no mail address,
no telephone number and no network address in these tables.

The tables are made with the first request after a good copy of the database
(`mayAddTables()` in `services/dbCopies`), all of them at once or none. Until then
accounts are off and everything else runs. Once they are there, no copy is asked for.
When a later version wants one table or index more, only what needs it waits for the
next good copy; whoever has an account notices nothing.

| Table | One row per | Notes |
|---|---|---|
| `player_accounts` | account | `handle` is the ID they log in with, in small letters. `name` is what is shown, `bare` the same name folded for the search in Settings. `games`, `results`, `bytes` and `seconds` are counted when something is saved. `playedDay` and `playedToday` hold `seconds` to 24 hours a day. An `id` is never used again |
| `player_secrets` | account | hashes only: password (scrypt, the cost stands in `passCost`) and restore code (sha256 of 99 random bits) |
| `player_sessions` | browser that is logged in | `tokenHash` is the sha256 of the key in the cookie `sid_player`. At most 10 per account, 180 days from the last visit |
| `player_saves` | key of the browser | what a game keeps in the browser, as text. `rev` is the time of saving in ms: a browser that sends an older one gets the newer value back. Which keys: `services/player/keys.json`, made by the website |
| `player_results` | best result per game, difficulty, level and kind | `kind` points, time (ms), moves, strokes, stars, streak. `plays` counts all that were sent |
| `player_totals` | one row | accounts, bytes of all saves, lines of all results. Mended at the start if it doesn't agree with the accounts |
| `player_days` | day (UTC) | accounts made on it. Stays when an account is deleted |

The games an account likes stand in `game_likes` under a hash of its `id`, beside those of
the guests (`services/games/likes.js`). What a browser liked as a guest goes to the account
when it logs in, and a game that both like counts once.

Everything that belongs to an account goes with it (`ON DELETE CASCADE`), its likes in the
same transaction. What is
deleted is overwritten in the file (`secure_delete`), and the write-ahead log is
emptied after an account was deleted. Copies of the database keep it as long as
they are kept.

One thing is not overwritten: when SQLite divides a full page in two, it leaves the
old copy of the rows that moved in the unused part of the page, until something is
written there. Blanking a row before it is deleted doesn't reach that copy, only a
`VACUUM` of the whole database does, and nobody is answered while that runs. In a trial
with 1,500 accounts of which 750 were deleted, an ID, a name or a line of a result was
still to be found in the file for four of them, never a hash of a password or a save.
So the page may say "deleted from the site", and not more.

`player_secrets` and `player_sessions` can't be opened in Settings, Database, and
their names are not told to the model that writes SQL there.

When all places are taken, accounts that keep nothing (no save, no result, no like, no other
name) and that nobody came back to after the day they were made on give up theirs
after 90 days, 200 at a time. Before that they stay.

Ceilings are in `services/player/rules.js`: 50,000 accounts, 1 GB of saves and
5,000,000 results for everybody together; 400 keys, 512 KB and 3,000 results for
one account, on its first day 300 KB and 500 results. When one is reached, only what
is new is refused, and accounts with less than 32 KB or 100 results go on.

How fast it may grow is in `services/player/limits.js`. In a day one address (IPv6: a
/56) may add 8 MB and 10,000 results and make 60 accounts; a /48 of IPv6 16 MB, 20,000
and 120; a /24 of IPv4, which many people share, 64 MB, 40,000 and 600. These counters
and those for wrong passwords are in `swarm_rate`, with names that begin with
`player:` and hold no ID and no address.

## Hot queries

| Query | Index |
|---|---|
| Who is this (every request) | primary key of `player_sessions`, then of `player_accounts` |
| Login | `handle` is unique |
| Saves and results of one player | primary keys, which begin with `playerId` |
| Settings: newest, last seen, most time | id, `idx_player_accounts_seen`, `idx_player_accounts_time`; a page goes on after the last line of the one before |
| Settings: search by the beginning of an ID or a name | unique `handle`, `idx_player_accounts_bare` |
| Accounts that were never used | `idx_player_accounts_unused`, which holds only those; then `game_likes` by its hash, for 200 at a time |
| Sessions of an account, sessions that have ended | `idx_player_sessions_player`, `idx_player_sessions_end` |
