# The locked room

A visitor's program is compiled and run on this server. It sees its own input and nothing else.

    room.js -> socket -> systemd starts one service -> warden.py -> bubblewrap -> gVisor -> inner -> the program

| file | what it does |
|---|---|
| `../room.js` | the one call for the judge: `open`, `compile`, `start`, `close`, and `state`, `check` |
| `../languages.js` | every version: how it is compiled and started, with the flags the well-known judges publish |
| `warden.py` | runs outside, one for each room. Builds the walls, looks at them, holds the limits, measures |
| `inner.c` | the first process inside. Takes files, starts one program at a time, says how it ended |
| `prove.mjs`, `hello.js` | the end of the setup: every wall and every version is tried, `installed.json` says what works |
| `scripts/judge-setup.sh` | puts room and compilers there, renews gVisor, takes everything away again |

## The two walls

1. **gVisor** is a kernel of its own. The program never speaks to the kernel of the server.
2. **The server's kernel**, set up by bubblewrap and systemd: no network, only the compilers to be seen and only to be read, limits for memory and
   processes, a list of refused system calls.

The warden looks at both for every room before anything of a visitor gets in. If one is missing, `open()` fails with `NO_ROOM` and nothing runs. There
is no switch to go on without. A room also ends with its connection: when the judge stops or crashes, systemd ends everything in it.

Walls need renewing. `judge-setup.sh renew` takes the newest gVisor from the list its makers sign, tries everything again and keeps the old one when
something differs. Nothing does that by itself: the owner presses it in the Server tab, or switches the daily clock on there (`switch on`, off after
the setup). After 90 days without a look at that list, no room opens.

## Limits and numbers

- Time is processor time of the whole room, memory is what the program holds at its highest, both read from the server's kernel by the warden.
  Nothing that comes out of a room is believed.
- One room 1800 MB, all rooms 3500 MB, at most four at once, each on a processor core of its own as long as there are enough.
- A program gets 24 runs in one sandbox, then a new one is made from the compiled files. After a memory limit, too.

## Tests

`npm run test:cage` on a Linux where the setup has run, elsewhere the tests are skipped. `.github/workflows/linux-cage.yml` runs everything on the kind
of computer the server has, for branches called `linux-cage…`.
