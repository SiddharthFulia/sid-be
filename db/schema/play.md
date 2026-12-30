# Schema — Rooms (/play)

Source: `services/rooms/tables.js`. Written by the rooms process (`workers/rooms.js`,
in a thread of its own), read by the API for Settings. See `services/rooms/README.md`.

No accounts and no addresses. A browser is known by `sha256('rooms:' + key)` of a
random key it made itself.

## `play_characters`

At most 50,000. When they are there, those go that nobody used for half a year; if there are none, new ones
are refused. New ones: 40 an hour from one address, 1000 from everybody together.

| Column | Type | Purpose |
|---|---|---|
| `id` | INTEGER PK | |
| `keyHash` | BLOB(32) NOT NULL | the browser |
| `slot` | INTEGER NOT NULL | 0 to 7 |
| `name` | TEXT NOT NULL | cleaned by `shared/names.js` |
| `look` | TEXT NOT NULL | JSON, cleaned by `cleanLook` |
| `createdAt` | TEXT NOT NULL | |
| `updatedAt` | TEXT NOT NULL | changed, or here again (noted once a day at most) |

## `play_matches`

At most 200,000; the oldest go, and their players with them.

| Column | Type | Purpose |
|---|---|---|
| `id` | INTEGER PK | |
| `game` | TEXT NOT NULL | id in `shared/games/list.js` |
| `options` | TEXT NOT NULL | JSON, what the host chose |
| `isOpen` | INTEGER NOT NULL | 0: a closed room |
| `startedAt` | TEXT NOT NULL | |
| `seconds` | INTEGER NOT NULL | length, without waiting |
| `seats`, `people` | INTEGER NOT NULL | players, and how many of them were no computers |
| `winner` | INTEGER | the seat; NULL: a draw or a team |
| `note` | TEXT NOT NULL | "Ada gave up." |
| `createdAt` | TEXT NOT NULL | when it ended |

## `play_players`

After 90 days names become "Player", here and in the note of the match; computers keep theirs. The thread of
the rooms that writes does it every hour, 100 at a time with pauses.

| Column | Type | Purpose |
|---|---|---|
| `matchId` | INTEGER NOT NULL FK CASCADE | ref `play_matches.id` |
| `seat` | INTEGER NOT NULL | PK together with `matchId` |
| `name` | TEXT NOT NULL | as it was shown |
| `bare` | TEXT NOT NULL | the same in small letters, without joiners (`bare()` in `shared/names.js`): for the search and for taking a name out. Empty for computers and when the name was taken out |
| `bot` | INTEGER NOT NULL | 0 a person, 1 to 3 how strong the computer was |
| `place`, `score` | INTEGER NOT NULL | place 1 won |

## `play_hours`

| Column | Type | Purpose |
|---|---|---|
| `day`, `hour`, `game` | TEXT, INTEGER, TEXT | PK, UTC, when the match ended |
| `matches`, `people`, `seconds` | INTEGER NOT NULL | sums |

## `play_load`

The hardest ten seconds of every hour in which a live match ran, for two years
(`services/rooms/hardest.js`). To read before `ROOMS_LIVE` is raised.

| Column | Type | Purpose |
|---|---|---|
| `day`, `hour` | TEXT, INTEGER | PK, UTC |
| `live`, `people` | INTEGER NOT NULL | rooms of live games, and who was in them, watchers included |
| `load` | REAL NOT NULL | the part of a core the loop used |
| `late99`, `longest` | REAL NOT NULL | ms the steps came late |
| `rate` | INTEGER NOT NULL | pictures a second at most, the lowest |
| `memory` | INTEGER NOT NULL | bytes |
| `hardness` | REAL NOT NULL | how close to a limit; the harder ones stay |

### Indexes

| Name | Columns | Query |
|---|---|---|
| `idx_play_characters_one` | UNIQUE `(keyHash, slot)` | the characters of a browser |
| `idx_play_characters_old` | `(updatedAt)` | those nobody used for half a year |
| `idx_play_matches_new` | `(createdAt)` | newest matches, a day |
| `idx_play_matches_game` | `(game, createdAt)` | the same for one game |
| `idx_play_players_bare` | `(bare)` | search by name, taking a name out |
| `idx_play_players_named` | `(matchId) WHERE bare <> ''` | the oldest matches that still have names |
