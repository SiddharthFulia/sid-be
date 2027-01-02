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

What it looks at, each time: gVisor answers as the kernel (`kernel`), nothing can be reached (`network`), every folder of the compilers is read only,
from the inside and in the list of the server's kernel (`readonly`), seven namespaces of its own (`apart`), both parts of gVisor have their own list of
system calls (`locked`), all processes are in the group that is measured (`held`), the group has its limits (`limits`), and the service around all of it has
its own limits and a part of the limits of all rooms together, refuses a system call of its list when it is tried, has no network, sees the compilers read
only and, where the setup may use sudo, is a user that exists for this one room only (`service`). Without sudo all rooms are the user of the server, and
only the two walls keep them apart.

A room that can't be ended from the inside, whatever the reason, takes its warden along after three seconds: systemd then ends everything of the service.

A change that makes a wall stronger raises `VERSION` in `warden.py` and `room.js`: then nothing runs until the setup has run again. Any other difference
between the installed room and this folder is told as `behind` by `judge-setup.sh state`.

Walls need renewing. `judge-setup.sh renew` takes the newest gVisor from the list its makers sign, tries everything again and keeps the old one when
something differs. Nothing does that by itself: the owner presses it in the Server tab, or switches the daily clock on there (`switch on`, off after
the setup). After 90 days without a look at that list, no room opens.

## Limits and numbers

- Time is the smaller one of the processor time of the whole room and the time on the clock. Memory is what the program holds at its highest. Both are read
  from the server's kernel by the warden. Nothing that comes out of a room is believed.
- gVisor keeps the memory of a program in one file in memory, and that is what counts (`shmem`). gVisor's own heap (`anon`) is left out: it grows by about
  8 MB and falls again, whatever the program does, so the same program would be told 8 MB more or less from room to room. The limit of the kernel holds both.
- Counted is everything the room holds, less what the same version held with an empty program when the setup measured it. Counting only from the opening
  looks the same and was wrong in some rooms: 8 MB that stand in every room are sometimes there at that moment already and mostly a little later, and then
  the program was told 8 MB too little. That was not all of it, see the next line.
- **The number can be about 10 MB too small.** Mostly it is right to 3 MB. Now and then a program that holds 50 MB is told 41 or 42, in Kotlin 40, probably
  because it uses again what stood in its room already, and that was taken off as not its own. The reason isn't proven. For C, C++, Rust, Go and Python the
  end of a process also brings gVisor's own count, so the number for a whole press is better there than the one of a single test. Java, Kotlin, JavaScript
  and TypeScript really hold more than a program asked for until they sweep, 100 MB in JavaScript were 119 to 127. `near` in `tests/judge/room/help.mjs`
  says how far off is still right.
- So a limit of 256 MB is none to the megabyte: a program may get about 10 MB more, and its language's `reserve` on top (0 in C, C++ and Rust, 16 in Go and
  Python, 48 to 64 in PyPy, JavaScript, TypeScript and C#; Java and Kotlin have 256, but their heap ends at the limit). The server is in no danger by that,
  the limits of the room and of all rooms together are the kernel's own and don't come from this number.
- Node keeps what it has only just made beside its heap, up to three times 64 MB in version 24. With 64 MB of reserve one of our own solutions was ended
  for its memory on ARM while it had 130 MB in use. So it gets `--max-semi-space-size=16`, as version 22 has by itself: 48 MB at most. In 33 of our
  solutions that cost 12 % more processor time all in all, and the highest memory of a whole process went from 344 to 197 MB (Windows, Node 24).
- Why the smaller one: every system call of a program goes to gVisor and back. On one processor core that is two changes of process, about 30 µs, and
  printing one line is one system call in Java, Go, Rust, C#, JavaScript and with `endl`. With two cores both sides wait busily for each other and it takes
  5 µs, but the processor time counts both. So a room has two cores, the clock is right when nobody else is there, and the processor time when somebody is.
  A program that works in two threads gets twice the work into the same limit by that. `totalCpuMs` tells all of it.
- One room 1800 MB, all rooms 3500 MB, at most four at once (a fifth waits for a place in `room.js`, and a room that is closed
  counts until its warden is gone), each on two processor cores of its own as long as there are enough. On a server with two cores
  they share both.
- The memory of a task belongs to the visitor's program alone. What the empty program of a version holds is measured by the setup (`base`), comes on top of
  the limit and is taken off from what is told. Runtimes get a `reserve` behind it (`languages.js`), because they grow while they run.
- What a compiler made can be kept and started in another room (`room.built()`, `open({ built })`). The warden takes it out of the room before any
  program runs, so no program can change it, and it looks at every name again before it puts it into a room. It is good for
  exactly the same text, version and setup only: that is sealed in with it, else `open()` fails with `BAD_BUILT`. `builtKey()` makes the name to keep it
  under, with the visitor in it, so that nobody sees by the time what others have sent.
- A program gets 24 runs in one sandbox, then a new one is made from the compiled files. Between two programs the warden waits until the memory of the
  last one has been given back; when that takes too long, it makes a new sandbox as well.

## Tests

`npm run test:cage` on a Linux where the setup has run, elsewhere the tests are skipped. `.github/workflows/linux-cage.yml` runs everything on the kind
of computer the server has, for branches called `linux-cage…`.
