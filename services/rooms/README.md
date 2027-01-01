# Rooms: playing together on /play

What the server and the page agree on. The shared code is in `shared/`; the website has a copy
(`src/components/play/shared/`), made by `node scripts/share-rooms.mjs <website>`. Nobody edits the copy.
`shared/protocol.js` holds the numbers that are named here in CAPITALS.

## 1. Processes

- The API gets the `upgrade` for `/ws/rooms` and hands the socket to its child `workers/rooms.js`
  (`handover.js`). No byte of a room passes the API afterwards. Before that it looks at path, Origin, size of
  the header and how many come at once (`doors.js`). While the child is not there: 503 at once, nobody queues.
- The child has the same doors on 127.0.0.1:ROOMS_PORT (4005, 0 = none), so that nginx can point there one day.
- It is started again after 1, 2, 4, 8, 15, 15 ... s, and after 1 s again once it ran for a minute. When it says nothing for
  15 s, or does not get ready in 30 s, it is killed. Its word comes by the clock on the wall, every 2 s, never counted in steps: a busy machine is no reason to end it.
  It ends itself above 400 MB. `ROOMS=off` in `.env`: no rooms at all.
- SIGTERM, SIGINT, or the API is gone: running rooms go to `data/rooms-running.json`, connections close with
  1012, the process ends. The next one reads the file if it is younger than two minutes, and deletes it.
  A match that was running waits up to 15 s for its players and starts with a new countdown.
- Before it is ready it lets every live game play by itself for a moment, 0.4 s for all together (`warm.js`): the first
  steps of a process are many times slower than later ones, and every room would wait for them.
- `data/rooms.pid`: a new process waits up to 3 s for the one before it. One that still runs then hangs and is
  killed, on Linux, where `/proc` says that it is ours. Neither file is needed: a full disk costs the restart, not the rooms.
- SQLite is only touched by a thread of its own (`storeThread.js`), the computer players of table games think in
  another (`thinkThread.js`, on Linux behind everything else on the machine: priority 19). When nothing can be
  saved, everything else works.
- Thinking is work too, though the loop doesn't see it. Computers think one after the other, 320 ms at most; from
  four in line on each gets less, 60 ms at least. A table gets its first computer player only while there are less than
  12 such tables, two for an address, and the thinking took no more than 0.3 of a core over the last ten seconds.
  A table among people always opens.
- `/api/stats` has `rooms`: rooms, players, live (rooms of live games with somebody in them), inLive (people there), playing (live matches that run),
  connections, memory, full, late50, late99 (ms, the last 8192 steps), longest (ms, the last ten minutes), load (the part of a core the loop uses),
  thinking (the part of a core the computers of the table games used over the last ten seconds, in a thread of their own), rate.

| File | |
|---|---|
| `handover.js`, `doors.js` | in the API: starting the child, giving it the sockets; the doors of both |
| `connections.js`, `wire.js` | connections and what each may send; frames |
| `hall.js` | every JSON message, the lobby, limits |
| `room.js` | a room from gathering to the rematch |
| `loop.js`, `live.js`, `turns.js`, `warm.js` | the clock; matches of live games; matches of table games; the moment before the first match |
| `restart.js`, `store.js`, `tables.js`, `owner.js`, `hardest.js` | the file for a restart; saving; the tables; the owner's questions; the hardest seconds of an hour |

## 2. Clock

The global tick counts steps of 1/128 s from the monotonic clock. One loop serves all rooms and catches up to 32
steps at once. After a longer pause the clock is put back instead: the ticks go on from where they were, pages
notice it by their pings. A match has `at`: steps run for ticks > `at`, state step n belongs to tick `at` + n.

Pictures go out 64 times a second at most, those of different rooms on different ticks. Everybody
gets 32 when the loop is busy for more than 30 % of the time, or late, and 16 from 50 %. From 45 % there are no new
rooms for live games (`full`) until it is below 30 % again; table games still open. Never fewer steps.

## 3. One connection

`<address>/ws/rooms`, one per tab, no compression. Text is JSON with `t`, binary is play. A message has 1 KB at
most. Five wrong ones in a minute close the connection (1008), as does no `hello` within 5 s.

### Page to server

| t | fields | answer |
|---|---|---|
| hello | p, key (`/^[A-Za-z0-9_-]{32,64}$/`), name ('' to look around), look, games: { id: v } | welcome, or no OLD |
| lobby | on | lobby, then lobby+ |
| open | game, options, isOpen, watch, seats | room, seat |
| join | code, seat (the token of an earlier seat), watch: true | room and seat, or wait, or no |
| answer | who, yes | the host lets somebody in or not |
| sit | to: a seat, or -1 to stand up and watch | room |
| ready | on | room; all are ready and enough: the countdown |
| bot | add: 1 to 3 (how strong), or drop: seat | host, not while playing |
| set | any of isOpen, watch, options, seats | host, not while playing |
| kick / hand | who | host: that browser stays out, and its address too if nobody else in the room has it / becomes the host |
| me | name, look | room |
| say | n in SAYINGS | said to all, at most 3 in 5 s |
| move | n: moves made so far, m | table, or no MOVE |
| offer / resign | | table games: offer or accept a draw (a move declines it); give up |
| leave | | left |
| save / drop / forget | char { slot 0 to 7, name, look } / slot / | chars |

### Server to page

| t | fields |
|---|---|
| welcome | p, tick, name as cleaned, chars, full (no new live rooms now), rate |
| no | to (the t of the request), code, say (a sentence for people) |
| lobby | rooms: [Card] |
| lobby+ | set: [Card], gone: [id]; at most once a second |
| wait | game, host (a name) |
| room | Room, after every change |
| seat | token, to come back with |
| begin | at, options, seats. With the countdown, so `at` is ahead. FULL follows (live) or table |
| end | result; the last picture comes before it |
| said | who, n |
| table | n, view, turn (seat or -1), left: [ms], since (tick), offer (seat or -1), last (a move) |
| chars | list |
| left | why: you, kicked, refused, closed, idle, elsewhere, owner; sometimes `say` |

    Card { id, game, options, seats: [null | { name, look, bot, ms }], status, watch, since }
    Room { id, key, game, options, isOpen, watch, status, at, host: pid, you: pid, round, result,
           seats: [null | { pid, name, look, ready, here, bot, wins, ms }], watchers: [{ pid, name }],
           asks: [{ pid, name, look, watch }] for the host }
    result { places: [{ seat, place, score, text?, name, bot }], note }

- `ms`: the way there and back as the server measured it, to the next ten; null when it is not known yet, not
  there for computers. A new value is only told when it moved by 30, every 10 s at most.
- `text` ("63.42 s") is shown in place of `score`. It isn't saved; a match in the history has the score and the note.
- `pid` means nothing outside the room. `id`: six letters, for open rooms. `key`: 128 random bits, the only way
  to a closed room, and there the host is asked too. The one who opened it comes in without asking.
- `since` of Card and Room is `Date.now()` of the opening. The lobby has open rooms only and never a key.
- Codes of `no`: OLD, NAME, FULL, GONE, SEATS, HOST, BUSY, MOVE, RATE, ASKED, MANY, OFF. OLD and OFF are about the
  whole page.

### Binary

    INPUT  u8 1 | u16 tick | u8 seen | the game's input.write()      when it changed or after 250 ms, 60 a second at most
    PING   u8 2 | u32
    FULL   u8 0x81 | u16 tick | write()                              the tick is `at` during a countdown
    DELTA  u8 0x82 | u16 tick | diff() against the picture before
    PONG   u8 0x83 | u32 as sent | u32 tick | u8 parts of 256 | i8 margin

- An input is used at exactly its step; one that is late at the next step; one more than EARLY ahead is refused.
  Its ticks never go backwards.
- `seen`: how many steps behind the page shows the others. The server cuts it to `mostSeen(trip, steps between
  pictures)`; `trip` is the median of its own last eight WebSocket pings, one a second. Not the page's word.
- While playing there are 8 pictures a second at least, also when nothing changed.
- `margin`: steps between arrival and use of the latest input since the last PONG, negative: late, 127: none came.
- Who reads too slowly misses pictures and then gets a FULL; after 10 s the line is closed. 25 s without a byte,
  or 15 pings without an answer: closed too.

## 4. A room

gather, countdown (COUNTDOWN), playing, result, and again when all are ready.

- Whose line is gone keeps the seat for BACK_WITHIN (`here: false`). Who comes back or watches gets begin and FULL.
- Idle: no input that changed for `idle` seconds of the game's entry; the seat is given up. Not while the game says
  that the seat is out (`isOut`): who is out may look on to the end.
- The host is gone: the next one who came. No people for 60 s, or nothing happened for 30 min: the room ends.
- The lobby's whole list goes to a line every 3 s at most. Who asks for it again sooner waits for it; who has it gets none.
- An address opens 6 rooms, 2 of them for live games. It makes 24 connections at once and then 2 a second.
- All rooms are taken: the one with the same single person in it for longest, over 5 min, ends for a new one. A live
  one also while they play against computers: once the match is over or has lasted 5 min.
- One person is left: they win, if the match was really under way (10 s, or two moves). Else it is called off.
- A game that throws ends its room and no other.
- Limits: ROOMS_LIVE (16) rooms for live games with ROOMS_LIVE_PEOPLE (100) people in them, watchers included; who
  has a seat in such a room can always sit down. 60 rooms in all, 2 of a browser, 6 of an address;
  rooms of that browser that everybody has left make way for its next one.
  ROOMS_CONNECTIONS (200) connections, 12 of an address; each costs nginx two of its worker_connections, which it
  has for all sites together. LIMITS.watchers. The names in CAPITALS are read from `.env`.
- Whom a connection counts for is in its ticket. Before every connection the page asks `GET /api/rooms/ticket` ->
  `{ ticket }` and connects with the sub-protocols `rooms, <ticket>`: the hash of the address, an end a minute later and
  a signature (`tickets.js`). X-Real-IP is only believed on /api/, where nginx sets it; on /ws/ it doesn't, and hands on
  what a visitor made up. All who come without a good ticket together have the limits of one address, except that
  sending one of them away is only for that browser. 120 tickets a minute for an address.

## 5. A game: shared/games/<id>.js, and its entry in games/list.js

No DOM, no clock, no `Math.random` or `Math.sin` (use `math.js`), no imports outside `shared/` but chess.js. The
state is plain JSON and goes on the same after a round trip. `tests/rooms/live-rules.test.mjs` checks every live game.

    create({ options, seats, seed }) -> state
    join(s, seat)   leave(s, seat)
    step(s, inputs)             inputs[seat]: the input, `hit` (buttons that went down) and `seen`; on the server
                                never null, a free seat has `neutral`. null: a page is guessing, go on as before
    over(s) -> null | { places: [{ seat, place, score, text }], note }  place 1 may be shared
    isOut(s, seat)                                                      optional: out of the match, and only looks on
    write(s, w)   read(r) -> state
    input: { neutral, write(input, w), read(r) -> input or null }
    bot(s, seat, mind) -> input                                         16 times a second; mind.level 1 to 3
    soft(s, seat) -> [numbers], softMost                                optional: corrections that fade, in the page

`text` is optional: at most 16 plain letters that say more than the number, or the room leaves it out. `{2}` in a note
becomes the name of seat 2; let it be the first word, then the name goes when somebody has theirs removed.

Without `late` the players close up to the first seats before the start and `seats` is how many they are. With it,
create() gets all places and leave() is called for the free ones. `secret: true`: a picture for each seat.

A table game (`kind: 'turns'`):

    create({ options, seats, seed, first })   turn(s) -> seat or -1   move(s, seat, m) -> null or a sentence why not
    over(s)   view(s, seat)   flag(s, seat) -> result          that seat's time is up, at a table of two
    out(s, seat)               with more than two: that seat plays no more (time, gave up, left), the others go on
    bot(s, seat, level, ms) -> m                               in a thread, `ms` to think; after 5 s it has given up

Clocks ("5+3": minutes, and seconds for every move), offering a draw and giving up belong to the room.

## 6. Tables

`db/schema/play.md`. A browser is `sha256('rooms:' + key)`. No addresses, no keys.

## 7. The owner, behind the vault

    GET    /api/admin/rooms          { on, tick: { late50, late99, longest, load, rate }, limits: { live, people }, connections, addresses, memory, rooms }
    GET    /api/admin/rooms/matches  ?game=&day=&q=&offset=   (q: two letters at least)   { more, matches: [{ ..., players }] }
    GET    /api/admin/rooms/days     ?from=&to=   { days: [{ day, game, matches, people, seconds }], hours: [24], hard: [...] }
    DELETE /api/admin/rooms/:id
    POST   /api/admin/rooms/names    { name } -> { removed }  it becomes "Player", in history and in running rooms

`hard` is for whoever wants to raise ROOMS_LIVE: the hardest ten seconds of every hour in which a live match ran, kept
for two years (`hardest.js`), of the last 31 of the days asked for. Hardest: closest to a limit, load against 0.45 or
late99 against 25 ms. Before raising it:

- `load` is the loop alone. The computers of the table games think in another thread (`thinking`), so look at the whole
  process as well (`top`) while somebody plays chess against the strongest computer.
- Load figures measured on Windows prove little: it only looks 64 times a second who is at work, and the loop wakes
  twice as often. A true 13 % showed as anything from 0 to 13 %. Linux counts exactly.
- Measured on the real server on 2026-12-31: 16 live rooms with 97 people, all that the limits allow, took 0.18 to 0.27
  of a core, and 99 of 100 steps were less than 2.7 ms late. Eight rooms with 46 people, all of them steering, took 0.136
  to 0.150 of a core. 99 of 100 steps were less than 1.9 ms late, everybody got 64 pictures a second, the process had
  106 MB, and the API answered as fast as before. That is 0.003 for a person. A person is what costs: the same rooms
  with computer players and one person each took 0.04 to 0.05. At 0.30 the pictures begin to get fewer. More than 16
  rooms has not been tried.

`addresses` is false when nginx did not say who asked for the last ticket: then there are none, and all visitors share
the limits of one address. `/api/stats` doesn't say it.

Days and hours are UTC and belong to the end of a match. `controllers/admin/rooms.js` has the details.

## 8. Trying it

    node --test "tests/rooms/*.test.mjs"     tests/rooms/client.mjs is a player without a page
    node scripts/rooms-load.mjs              many rooms with players against a server of its own

## 9. The way back

`ROOMS=off` in `.env` and a restart of the API: no rooms, everything else as before. An older version of the server runs
beside these tables too, it doesn't know them. But while one from before the rooms runs, ask no database questions in
Settings: its `services/admin/dbExplorer.js` sends a sample row of every table to the AI outside, names of players included.
