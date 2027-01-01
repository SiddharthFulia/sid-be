#!/usr/bin/python3
"""The warden of one room. systemd starts one for every connection and ends everything it started when the connection ends.

    room.js  <- one connection ->  warden.py  ->  bubblewrap  ->  gVisor  ->  inner  ->  the visitor's program
             (judge process)       (own service)  (wall 2)       (wall 1)   (init)

Wall 1, gVisor: the program never speaks to the server's kernel, only to gVisor's own one.
Wall 2, the server's kernel: a service with limits of its own, and in it namespaces without a network in which only the compilers can be
seen, read only. It holds even when wall 1 is broken, and it is set up by other programs than wall 1.
The warden looks at both before it lets anything run, for every room, and ends the room when one of them isn't there.

Frames in both directions: one letter, four bytes of length, then the content. What comes out of a room is only passed on or compared,
never believed: time and memory are read from the server's kernel here.
"""
import base64
import ctypes
import errno
import fcntl
import json
import os
import re
import select
import signal
import struct
import subprocess
import sys
import tempfile
import time

VERSION = 1
HOME = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SLOTS = 24            # programs one after the other in one sandbox; after that a new one is made
TICK = 0.01           # how often time and memory are looked at
QUICK, FIRST = 0.003, 0.06      # and in the first moments of a program or a lap, so that a short one is seen at its highest as well
STEP = 0.001          # and while its memory grows: a program may give back what it took a moment later
GATHER = 0.001        # a program that prints piece by piece: how long its pieces gather before they are fetched
PIECE = 8 << 20       # numbers of the same program differ by exactly this much. It looks like a piece gVisor takes for each process of its own; to be proven or dropped
CALM = 4 << 20        # what may be left of the last program when the next one starts
REST = 0.15           # how long that may take before a new sandbox is made instead
TIGHT = 5             # looks in a row at which the room stands above the line where the kernel slows it down, then the program has too much memory
PACKED = 96 << 20     # what a compiler may leave behind
BUILT = 16 << 20      # and how much of it may be given out for another room with the same program
MEASURED = ('--directfs=true', '--overlay2=all:memory', '--file-access=shared')     # other ways to read files, only for tests/judge/room/measure.mjs
SPARE = 48            # MB above the limit before the kernel ends the room: what gVisor itself needs more with a large program, its own heap
MOST = 5000           # files a compiler may leave behind
BEHIND = 128 << 20    # from the limit at which the kernel slows the room down to the one at which it ends it
NAME = re.compile(r'^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$')
# The limits of the service as the setup writes them. Anything larger, or none, and no room opens.
SERVICE = {'memory.max': 1800 << 20, 'memory.swap.max': 0, 'pids.max': 800}
SLICE = {'memory.max': 3500 << 20, 'memory.swap.max': 0, 'pids.max': 2500}      # all rooms together
GROUP = '/sys/fs/cgroup' + open('/proc/self/cgroup').read().strip().split(':')[-1]
ROOM = GROUP + '/room'


class Broken(Exception):
    """The room itself failed, not the visitor's program."""
    log = None


class Stays(Broken):
    """Something of the room can't be ended from here. The warden goes, and systemd ends everything of the service."""


class Leaves(Exception):
    """A compiler left something that can't be taken on. That is the visitor's program, not the room."""


def read(path):
    with open(path) as f:
        return f.read()


def write(path, text):
    with open(path, 'w') as f:
        f.write(str(text))


def facts(pid):
    """What the kernel says about a process."""
    return dict(x.split(':\t', 1) for x in read('/proc/%s/status' % pid).splitlines() if ':\t' in x)


def below(path, most):
    """A limit that is there and no larger than it has to be."""
    try:
        got = read(path).strip()
    except OSError:
        return False
    return got.isdigit() and int(got) <= most


def locked(seen, own):
    """gVisor's own lists of allowed system calls. They come on top of the one of the service, which the warden has as well (own).
    Both of its parts need one: the kernel it is, and the helper that reads the files of the server for it."""
    for part in ('runsc-sandbox', 'runsc-gofer'):
        rows = [s for name, s in seen if name == part]
        if not rows or not all(s.get('NoNewPrivs') == '1' and s.get('Seccomp') == '2' and int(s.get('Seccomp_filters', 0)) > own for s in rows):
            return False
    return True


def fixed(mounts):
    """Every folder of the server that the room can see is read only for the room, as the server's kernel keeps it."""
    got = {}
    for row in mounts.splitlines():
        part = row.split(' ')
        got[part[4]] = part[5].split(',')
    return all('ro' in got.get(x, ()) for x in ('/base', '/lang', '/room', '/gvisor'))


def refuses():
    """Is the service's own list of system calls in force? Other lines of the unit are filters as well, so a number of them says nothing.
    Asks for one harmless thing on the list, the number of its own keyring, and wants to hear "not permitted"."""
    libc = ctypes.CDLL(None, use_errno=True)
    return libc.syscall(ctypes.c_long(219 if os.uname().machine == 'aarch64' else 250), 0, ctypes.c_long(-3), 0) == -1 and ctypes.get_errno() == errno.EPERM


def own_user():
    """Where the setup may use sudo, systemd makes a user for this room alone and says its name; it ends with the number of the room.
    Without sudo every room is the user of the server, and only the namespaces keep them apart."""
    if HOME != '/opt/sid-judge':
        return os.getuid() != 0
    return os.getuid() not in (0, os.stat(HOME).st_uid) and os.environ.get('USER') == 'sj-' + os.path.basename(GROUP)[len('sid-judge@'):-len('.service')]


def service():
    """What systemd put around the warden and everything it starts. Gives what is missing."""
    me, around = facts('self'), os.path.dirname(GROUP)
    nets = [x.split(':')[0].strip() for x in read('/proc/self/net/dev').splitlines()[2:]]
    return [k for k, v in {
        'limits': all(below(GROUP + '/' + k, v) for k, v in SERVICE.items()),
        'together': os.path.basename(around) == 'sidjudge.slice' and all(below(around + '/' + k, v) for k, v in SLICE.items()),
        'calls': me.get('Seccomp') == '2' and refuses(), 'rights': me.get('NoNewPrivs') == '1',
        'network': nets == ['lo'], 'files': os.statvfs(HOME).f_flag & os.ST_RDONLY, 'user': own_user(),
    }.items() if not v]


def number(path, key):
    for row in read(path).splitlines():
        if row.startswith(key + ' '):
            return int(row.split()[1])
    return 0


def number_of(path):
    return int(read(path))


# ── the connection ──────────────────────────────────────────────────────────

def plain(name):
    """The name of a file below /box, with nothing in it that leads out of there."""
    return bool(name) and len(name) <= 400 and b'\0' not in name and not {b'', b'.', b'..'} & set(name.split(b'/'))


def wrap(files):
    index = json.dumps([[name.hex(), mode, len(content)] for name, (mode, content) in files.items()]).encode()
    return struct.pack('>I', len(index)) + index + b''.join(content for mode, content in files.values())


def unwrap(blob):
    """What another room built. It comes from the judge, not from a program; it is looked at all the same."""
    try:
        at = 4 + struct.unpack('>I', blob[:4])[0]
        rows, files = json.loads(blob[4:at]), {}
        for name, mode, size in rows:
            name = bytes.fromhex(name)
            if not plain(name) or size < 0 or len(files) >= MOST or at + size > len(blob):
                raise ValueError(name)
            files[name], at = (mode & 0o755, blob[at:at + size]), at + size
        if at != len(blob) or not files:
            raise ValueError(at)
    except (struct.error, ValueError, TypeError) as e:
        raise Broken('what was built before cannot be read') from e
    return files


class Line:
    def __init__(self):
        self.inn, self.out, self.buf = 0, 1, b''

    def send(self, kind, content=b''):
        if not isinstance(content, (bytes, bytearray)):
            content = json.dumps(content, separators=(',', ':')).encode()
        data = memoryview(kind.encode() + struct.pack('>I', len(content)) + bytes(content))
        while data:
            data = data[os.write(self.out, data):]

    def fill(self):
        """Takes what has arrived. An end of the connection ends the room."""
        got = os.read(self.inn, 1 << 18)
        if not got:
            raise SystemExit(0)
        self.buf += got

    def frames(self):
        while len(self.buf) >= 5:
            size = struct.unpack('>I', self.buf[1:5])[0]
            if size > 1 << 26:
                raise SystemExit(0)
            if len(self.buf) < 5 + size:
                return
            kind, content = chr(self.buf[0]), self.buf[5:5 + size]
            self.buf = self.buf[5 + size:]
            yield kind, content


# ── the two walls ───────────────────────────────────────────────────────────

def groups():
    """The warden in one group, the room in another: the limits and the measurements are those of the room alone."""
    os.makedirs(GROUP + '/warden', exist_ok=True)
    write(GROUP + '/warden/cgroup.procs', os.getpid())
    write(GROUP + '/cgroup.subtree_control', '+memory +pids')
    os.makedirs(ROOM, exist_ok=True)
    for place in (GROUP + '/warden', ROOM):       # to be seen by everybody, like all the others: who looks for what is left must not be told "nothing"
        os.chmod(place, 0o755)
    write(ROOM + '/memory.oom.group', 1)


def spec():
    ro = ['ro', 'nosuid', 'nodev']
    return {
        'ociVersion': '1.0.0', 'hostname': 'room',
        'process': {
            'user': {'uid': 0, 'gid': 0}, 'cwd': '/', 'args': ['/room/inner'], 'env': ['PATH=/usr/bin'], 'noNewPrivileges': True,
            'capabilities': {k: ['CAP_SETUID', 'CAP_SETGID', 'CAP_KILL', 'CAP_CHOWN', 'CAP_FOWNER', 'CAP_DAC_OVERRIDE', 'CAP_SYSLOG', 'CAP_SYS_RESOURCE', 'CAP_SYS_ADMIN', 'CAP_SETPCAP']
                             for k in ('bounding', 'effective', 'permitted')},
            'rlimits': [{'type': 'RLIMIT_NOFILE', 'hard': 1024, 'soft': 1024}, {'type': 'RLIMIT_CORE', 'hard': 0, 'soft': 0}],
        },
        'root': {'path': '/base', 'readonly': True},
        'mounts': [
            {'destination': '/proc', 'type': 'proc', 'source': 'proc'},
            {'destination': '/room', 'type': 'bind', 'source': '/room', 'options': ['bind', *ro]},
            {'destination': '/lang', 'type': 'bind', 'source': '/lang', 'options': ['bind', *ro]},
            {'destination': '/box', 'type': 'tmpfs', 'source': 'tmpfs', 'options': ['size=%dm' % (PACKED >> 20), 'nosuid', 'nodev']},
            {'destination': '/tmp', 'type': 'tmpfs', 'source': 'tmpfs', 'options': ['size=128m', 'nosuid', 'nodev']},
        ],
        'linux': {'namespaces': [{'type': t} for t in ('pid', 'network', 'ipc', 'uts', 'mount')]},
    }


def bwrap():
    return '/usr/bin/bwrap' if os.path.exists('/usr/bin/bwrap') else HOME + '/bin/bwrap'


class Sandbox:
    def __init__(self, cores, more, talk):
        self.pipes, keep, passed = [], [], []
        self.talk = tempfile.mkdtemp(prefix='talk-') if talk else None

        def pipe(outward):
            r, w = os.pipe2(os.O_CLOEXEC)
            mine, theirs = (w, r) if outward else (r, w)
            fcntl.fcntl(mine, fcntl.F_SETFL, os.O_NONBLOCK)
            keep.append(theirs)
            return mine, theirs

        self.orders, theirs = pipe(True)
        passed.append((theirs, 3))
        self.answers, theirs = pipe(False)
        passed.append((theirs, 4))
        for slot in range(SLOTS):
            three = []
            for i in range(3):
                mine, theirs = pipe(i == 0)
                three.append(mine)
                passed.append((theirs, 10 + 3 * slot + i))
            self.pipes.append(three)
        self.status, theirs = pipe(False)
        bundle = os.memfd_create('spec')
        os.write(bundle, json.dumps(spec()).encode())
        os.lseek(bundle, 0, 0)
        keep.append(bundle)
        self.slot, self.buf, self.dead, self.pid = 0, b'', False, None
        self.killed, self.full = (number(ROOM + '/memory.events', x) for x in ('oom_kill', 'oom'))
        self.limit('max', 'max')
        args = [
            bwrap(), '--unshare-user', '--unshare-pid', '--unshare-net', '--unshare-ipc', '--unshare-uts', '--unshare-cgroup',
            '--uid', '0', '--gid', '0', '--cap-add', 'ALL', '--die-with-parent', '--new-session', '--clearenv',
            '--json-status-fd', str(theirs), '--proc', '/proc', '--dev', '/dev', '--tmpfs', '/state', '--tmpfs', '/tmp', '--dir', '/bundle',
            '--ro-bind-data', str(bundle), '/bundle/config.json', '--ro-bind', HOME + '/base', '/base', '--ro-bind', HOME + '/lang', '/lang',
            '--ro-bind', HOME + '/gvisor', '/gvisor', '--ro-bind', HOME + '/room', '/room', *(['--bind', self.talk, '/log'] if talk else []), '--chdir', '/',
            '/gvisor/runsc', '--root', '/state', '--rootless', '--network=none', '--ignore-cgroups', '--host-settings=ignore', '--platform=systrap',
            '--directfs=false', '--overlay2=none', '--file-access-mounts=exclusive', *(['--debug', '--debug-log=/log/'] if talk else []), *more,
            'run', '--bundle', '/bundle', *[x for m, n in passed for x in ('--pass-fd', '%d:%d' % (m, n))], 'room',
        ]

        self.call = ' '.join(args)

        def first():
            write(ROOM + '/cgroup.procs', os.getpid())
            if cores:
                os.sched_setaffinity(0, cores)

        self.process = subprocess.Popen(args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                        pass_fds=keep, preexec_fn=first, start_new_session=True)
        for fd in keep:
            os.close(fd)
        try:
            self.walls = self.look(self.line(15))
        except Exception as e:
            why = e if isinstance(e, Broken) else Broken('%s: %s' % (type(e).__name__, e))
            if not self.end():
                why = Stays('%s; and the room does not end' % why)
            if talk:
                why.log = self.told()
            raise why
        self.base, self.fixed, self.last, self.some = self.memory(), self.held(), 0, self.stands()

    def told(self):
        """Everything gVisor wrote down about a room that did not open, with the exact call. Only when somebody asks (judge-setup.sh look)."""
        parts = ['the call: ' + self.call]
        for name in sorted(os.listdir(self.talk)):
            rows = [x[:500] for x in open(os.path.join(self.talk, name), errors='replace').read().splitlines()]
            parts.append('== %s, %d lines' % (name, len(rows)))
            parts += rows if len(rows) < 220 else rows[:60] + ['   …'] + rows[-160:]
        return '\n'.join(parts)[:400000]

    def look(self, up):
        """Every wall, seen from outside where that is possible. Anything that isn't as it must be ends the room."""
        inside = dict(x.split('=') for x in up.split()[1:])
        first = json.loads(os.read(self.status, 4096).split(b'\n')[0] or b'{}').get('child-pid')
        try:
            apart = first and all(os.stat('/proc/self/ns/' + k).st_ino != os.stat('/proc/%d/ns/%s' % (first, k)).st_ino for k in ('user', 'net', 'pid', 'mnt', 'ipc', 'uts', 'cgroup'))
            only = fixed(read('/proc/%d/mountinfo' % first))
        except (OSError, TypeError, IndexError) as e:
            apart, only, first = False, False, str(e)
        seen, own, around = [], int(facts('self').get('Seccomp_filters', 0)), service()
        for pid in read(ROOM + '/cgroup.procs').split():
            try:
                s = facts(pid)
                seen.append((read('/proc/%s/cmdline' % pid).split('\0')[0] or s['Name'], s))
                if seen[-1][0] == 'runsc-sandbox':
                    self.pid = pid
            except OSError:
                continue
        walls = {
            'kernel': inside.get('kernel') == '1', 'network': inside.get('network') == '0', 'readonly': inside.get('readonly') == '1' and only,
            'apart': bool(apart), 'locked': locked(seen, own), 'held': len(seen) > 2, 'service': not around,
            'limits': all(os.path.exists(ROOM + '/' + x) for x in ('memory.high', 'memory.max', 'pids.max')),
        }
        self.seen = ', '.join('%s %s/%s' % (name, s.get('NoNewPrivs'), s.get('Seccomp_filters')) for name, s in seen)
        missing = [k for k, v in walls.items() if not v]
        if missing:
            raise Broken('a wall is missing: %s (%s, %s, own %s, around it: %s, %d processes: %s)' % (', '.join(missing), up, first, own, ' '.join(around) or 'all', len(seen), self.seen))
        return walls

    # what the first process inside says

    def more(self, wait):
        if not select.select([self.answers], [], [], max(0, wait))[0]:
            return False
        got = os.read(self.answers, 1 << 18)
        if not got:
            self.dead = True
            raise Broken('the room ended by itself: ' + self.words())
        self.buf += got
        return True

    def words(self):
        try:
            fcntl.fcntl(self.process.stdout, fcntl.F_SETFL, os.O_NONBLOCK)
            time.sleep(0.05)
            return (self.process.stdout.read() or b'')[-1500:].decode('utf8', 'replace').strip()
        except OSError:
            return ''

    def line(self, wait):
        until = time.monotonic() + wait
        while b'\n' not in self.buf:
            if not self.more(until - time.monotonic()) and time.monotonic() >= until:
                raise Broken('the room does not answer: ' + self.words())
        row, self.buf = self.buf.split(b'\n', 1)
        return row.decode('utf8', 'replace')

    def take(self, size, wait=10):
        until = time.monotonic() + wait
        while len(self.buf) < size:
            if not self.more(until - time.monotonic()) and time.monotonic() >= until:
                raise Broken('the room does not answer')
        got, self.buf = self.buf[:size], self.buf[size:]
        return got

    def order(self, data):
        data = memoryview(data)
        while data:
            if not select.select([], [self.orders], [], 10)[1]:
                raise Broken('the room takes no orders')
            try:
                data = data[os.write(self.orders, data):]
            except BrokenPipeError:
                self.dead = True
                raise Broken('the room ended by itself: ' + self.words())

    def put(self, files):
        for name, (mode, content) in files.items():
            self.order(b'put %s %o %d\n' % (name.hex().encode(), mode, len(content)) + content)
            if self.line(10) != 'ok':
                raise Broken('a file could not be put into the room')

    def seal(self):
        self.order(b'seal\n')
        self.line(10)

    def pack(self):
        files, size = {}, 0
        self.order(b'pack\n')
        while True:
            row = self.line(10).split(' ')
            if row == ['packed']:
                return files
            if row == ['beyond']:
                raise Leaves('A name in the program is too long for the files of the compiler.')
            if len(row) != 4 or row[0] != 'file':
                raise Broken('the room packs something else')
            name, more = bytes.fromhex(row[1]), int(row[3])
            if not plain(name) or more < 0:
                raise Broken('the room packs something else')
            size += more
            if size > PACKED or len(files) >= MOST:
                raise Leaves('The compiled program is too large: %s.' % ('more than %d MB' % (PACKED >> 20) if size > PACKED else 'more than %d files' % MOST))
            files[name] = (int(row[2], 8) & 0o755, self.take(more))

    # measured by the server's kernel

    def cpu(self):
        return number(ROOM + '/cpu.stat', 'usage_usec') / 1000

    def memory(self, kind='shmem'):
        """What the programs in the room hold. gVisor keeps all of their memory, and the files they write, in one file in memory ("shmem"). Its own heap
        ("anon") isn't counted here: it grows by eight megabytes and falls again when gVisor sweeps, whatever the program does. The kernel's limit holds both."""
        return number(ROOM + '/memory.stat', kind)

    def stands(self):
        """How many processes the server sees in this room. gVisor makes one for every program in it, some beforehand, and uses them again."""
        return read(ROOM + '/cgroup.procs').count('\n')

    def kernel(self):
        """What gVisor itself did so far: its processor time in ms, and how often it read from and wrote to the server. Only to be measured, nothing hangs on it."""
        try:
            io = dict(x.split(': ') for x in read('/proc/%s/io' % self.pid).splitlines())
            return time.clock_gettime((~int(self.pid) << 3) | 2) * 1000, int(io['syscr']), int(io['syscw'])
        except (OSError, KeyError, ValueError, TypeError):
            return None

    def rest(self, need):
        """gVisor gives back what a program held a moment after its end. The next one waits for that, else it would be told as its own.
        need: what the empty program of this version holds, None when nobody has measured it yet. Gives the time, or None when it doesn't come down."""
        if need is not None and self.last <= need + CALM:
            return 0
        at, was, calm = time.monotonic(), self.memory(), 0
        while calm < 3 or need is not None and was - self.base > need + CALM:
            if time.monotonic() - at > REST:
                return None
            time.sleep(0.002)
            now = self.memory()
            calm, was = calm + 1 if was - now < CALM >> 4 else 0, now
        return round((time.monotonic() - at) * 1000, 1)

    def held(self):
        """All of it that can't be given back: what the kernel holds against memory.max."""
        s = dict(x.split() for x in read(ROOM + '/memory.stat').splitlines())
        return int(read(ROOM + '/memory.current')) - int(s['active_file']) - int(s['inactive_file'])

    def limit(self, high, most):
        """At the first one the kernel slows the room down, so that the next tick ends the program. The second ends the room."""
        self.high = high
        write(ROOM + '/memory.max', most)
        write(ROOM + '/memory.high', high)

    def crowded(self):
        """Has the kernel begun to slow the room down? A program can also make gVisor itself large, with thousands of full pipes for example. That isn't
        counted as its memory, and without this look it would crawl on at that line until its time is up."""
        return number_of(ROOM + '/memory.current') > self.high and self.held() > self.high

    def ran_over(self):
        return number(ROOM + '/memory.events', 'oom') > self.full

    def robbed(self):
        """Ended because the server, or all rooms together, had no memory left. That is not the fault of this program."""
        return number(ROOM + '/memory.events', 'oom_kill') > self.killed and not self.ran_over()

    def end(self):
        """Ends everything of the room, also when it never came into its group: bubblewrap takes what it started along. False when something stays."""
        self.dead = True
        until, gone = time.monotonic() + 3, False
        while not gone and time.monotonic() < until:
            left = read(ROOM + '/cgroup.procs').split()
            gone = not left and self.process.poll() is not None
            if left:
                try:
                    write(ROOM + '/cgroup.kill', 1)
                except OSError:
                    for pid in left:
                        try:
                            os.kill(int(pid), signal.SIGKILL)
                        except OSError:
                            pass
            if not gone:
                self.process.kill()
                time.sleep(0.005)
        self.process.stdout.close()
        for fd in [self.orders, self.answers, self.status] + [x for three in self.pipes for x in three if x is not None]:
            try:
                os.close(fd)
            except OSError:
                pass
        return gone


# ── one program ─────────────────────────────────────────────────────────────

class Program:
    """A process in the room, its limits and what it needed. Laps: one process may get many tests, each with limits of its own."""

    def __init__(self, box, job, uid, keep_first):
        self.box, self.job, self.reason, self.ended, self.keep = box, job, None, None, keep_first
        self.stdin, self.stdout, self.stderr = box.pipes[box.slot]
        box.pipes[box.slot] = [None] * 3
        slot, box.slot = box.slot, box.slot + 1
        write(ROOM + '/pids.max', int(job['processes']) + 200)
        memory = int(job['memory'])
        most = box.fixed + ((memory + memory // 32 + SPARE) << 20)
        box.limit(most, most + BEHIND)
        block = b''.join(x.encode() + b'\0' for x in job['argv'] + job['env'])
        self.waiting, self.closing, self.err, self.err_all = [], False, b'', 0
        self.peak = self.top = self.last = self.bare = self.bare_peak = self.bare_top = 0
        self.rising, self.tight = False, 0
        self.way = [] if os.path.exists(HOME + '/measure') else None      # how the memory went up and down, only to be measured
        self.heard, self.hold = {}, {}
        self.born = self.looked = time.monotonic()
        self.first_cpu = box.cpu()
        self.lap(job)
        box.order(b'run %d %d %d %d %d %d %d\n' % (slot, uid, int(job['processes']), int(job.get('fileBytes', 64 << 20)), int(job['stack']) << 20, len(job['argv']), len(block)) + block)

    def lap(self, limits):
        self.cpu0, self.at0, self.peak, self.out, self.bare_peak = self.box.cpu(), time.monotonic(), 0, 0, 0
        self.cpu_limit, self.wall_limit = float(limits['cpuMs']), float(limits['wallMs'])

    def times(self):
        """What counts as the time of a program, and the time on the clock. gVisor waits busily on one core for what the program does on the other, so
        the processor time of a program that prints a lot is twice what it needs; and a busy server makes the clock run on. The smaller one is free of both."""
        wall = (time.monotonic() - self.at0) * 1000
        return min(self.box.cpu() - self.cpu0, wall), wall

    def used(self):
        self.seen()
        cpu, wall = self.times()
        return {'cpuMs': round(cpu, 1), 'wallMs': round(wall, 1), 'memory': self.peak, 'bare': self.bare_peak}

    def seen(self):
        some, now = self.box.stands(), max(0, self.box.memory() - self.box.base)
        # The same without gVisor's pieces. They come a moment before or after their process, so only what two looks in a row see counts.
        bare = max(0, now - max(0, max(some, self.box.stands()) - self.box.some) * PIECE)
        both, self.bare = min(bare, self.bare), bare
        self.bare_peak, self.bare_top = max(self.bare_peak, both), max(self.bare_top, both)
        self.peak, self.top = max(self.peak, now), max(self.top, now)
        if self.way is not None and len(self.way) < 200 and (not self.way or abs(now - self.way[-1][1]) > CALM >> 3):
            self.way.append([round((time.monotonic() - self.born) * 1000, 1), now, some])
        return now

    def stop(self, reason):
        """Ends it. The room itself goes on, if the order is heard; else the room ends with it."""
        if self.reason:
            return
        self.reason, self.stopped_at = reason, time.monotonic()
        if self.ended:
            return
        try:
            write(ROOM + '/memory.high', 'max')
            self.box.order(b'kill\n')
        except (Broken, OSError):
            pass

    def watch(self):
        """Every tick: over a limit?"""
        if self.reason:
            if time.monotonic() - self.stopped_at > 1.5:
                raise Broken('the program did not end')
            return
        self.looked, was, now = time.monotonic(), self.last, self.seen()
        self.last, self.rising = now, now - was > CALM >> 2
        cpu, wall = self.times()
        self.tight = self.tight + 1 if self.box.crowded() else 0
        if now > int(self.job['memory']) << 20 or self.tight >= TIGHT:
            self.stop('memory')
        elif cpu > self.cpu_limit or wall > self.wall_limit:
            self.stop('time')

    def feed(self, data):
        self.waiting.append(memoryview(data))

    def pour(self, line):
        """Input into the program, as much as it takes now."""
        done = 0
        try:
            while self.waiting:
                n = os.write(self.stdin, self.waiting[0][:1 << 16])
                done += n
                self.waiting[0] = self.waiting[0][n:]
                if not self.waiting[0]:
                    self.waiting.pop(0)
        except BlockingIOError:
            pass
        except BrokenPipeError:
            done += sum(len(x) for x in self.waiting)
            self.waiting, self.closing = [], True
        if done:
            line.send('a', struct.pack('>I', done))
        self.shut()

    def shut(self):
        if self.closing and not self.waiting and self.stdin is not None:
            os.close(self.stdin)
            self.stdin = None

    def drain(self, which, line, pass_on):
        fd = getattr(self, which)
        try:
            got = os.read(fd, 1 << 16)
        except BlockingIOError:
            return False
        if not got:
            os.close(fd)
            setattr(self, which, None)
            return False
        # The first piece goes on at once. When the next ones follow at its heels, each of them would wake this process, which costs more than the printing.
        now = time.monotonic()
        self.hold[which] = now + GATHER if now - self.heard.get(which, 0) < 2 * GATHER and len(got) < 1 << 14 else 0
        self.heard[which] = now
        if which == 'stderr':
            self.err_all += len(got)
            if len(self.err) < self.keep:
                self.err += got[:self.keep - len(self.err)]
            if self.err_all > 32 << 20:
                self.stop('output')
        else:
            room = int(self.job['outputBytes']) - self.out
            self.out += len(got)
            if room > 0 and not self.reason:
                pass_on(got[:room])
            if self.out > int(self.job['outputBytes']):
                self.stop('output')
        return True

    def close(self):
        for which in ('stdin', 'stdout', 'stderr'):
            fd = getattr(self, which)
            if fd is not None:
                os.close(fd)
                setattr(self, which, None)


# ── the room ────────────────────────────────────────────────────────────────

class Warden:
    def __init__(self):
        self.line, self.box, self.files, self.sealed, self.program, self.cores, self.extra = Line(), None, {}, False, None, None, []
        self.talk, self.unfit = False, None

    def sandbox(self):
        if self.box and (self.box.dead or self.box.slot >= SLOTS):
            self.drop()
        if not self.box:
            self.box = Sandbox(self.cores, self.extra, self.talk)
            self.box.put(self.files)
            if self.sealed:
                self.box.seal()
        return self.box

    def drop(self):
        box, self.box = self.box, None
        if box and not box.end():
            raise Stays('the room does not end')

    def go(self, job, uid, keep_first, pass_on):
        """Runs one program to its end and says how it ended."""
        box = self.sandbox()
        rested = box.rest(None if job.get('base') is None else int(job['base']) << 20) if box.last else 0
        # What gVisor itself still holds after the last program is missing for the next one. Half of what is meant for it gone: a new sandbox.
        if rested is None or box.last and box.held() > box.fixed + (int(job.get('base') or 0) + SPARE // 2 << 20):
            self.drop()
            box, rested = self.sandbox(), -1
        before = box.kernel() if os.path.exists(HOME + '/measure') else None
        p = self.program = Program(box, job, uid, keep_first)
        broken = None
        try:
            while not p.ended:
                for kind, content in self.line.frames():
                    self.during(kind, content)
                now = time.monotonic()
                due = p.looked + (STEP if p.rising else QUICK if now - p.at0 < FIRST else TICK)
                held = [t for t in p.hold.values() if t > now]
                reads = [self.line.inn, box.answers] + [getattr(p, x) for x in ('stdout', 'stderr') if getattr(p, x) is not None and p.hold.get(x, 0) <= now]
                writes = [p.stdin] if p.stdin is not None and p.waiting else []
                r, w, _ = select.select(reads, writes, [], max(0, min([due, *held]) - now))
                if p.stdout in r:
                    p.drain('stdout', self.line, pass_on)
                if p.stderr in r:
                    p.drain('stderr', self.line, pass_on)
                if w:
                    p.pour(self.line)
                if self.line.inn in r:
                    self.line.fill()
                if box.answers in r and box.more(0) or b'\n' in box.buf:
                    row = box.line(1).split(' ')
                    if row[0] != 'end':
                        raise Broken('the room says something else')
                    p.ended = [int(x) for x in row[1:4]]
                elif time.monotonic() >= due or p.reason:
                    p.watch()
        except Broken as e:
            broken = str(e)
        last = p.used()
        # Everything of the program is gone by now, so what it wrote lies in the pipes already.
        for which in ('stdout', 'stderr'):
            while getattr(p, which) is not None and p.drain(which, self.line, pass_on):
                pass
        last['totalCpuMs'] = round(box.cpu() - p.first_cpu, 1)
        after = before and box.kernel()
        if after:
            last['kernel'] = [round(b - a, 1) for a, b in zip(before, after)]
            last['heap'], last['start'] = box.memory('anon'), [box.base, box.some]
            last['way'] = p.way
        code, sig, rss = p.ended or (None, 0, 0)
        if p.reason:
            end = p.reason
        elif box.ran_over():
            end = 'memory'
        elif broken or box.robbed():
            end, broken = 'broken', 'the server had no memory left for this room' if box.robbed() else broken
        else:
            end = 'signal' if sig else 'exit'
        last['lap'], last['memory'], last['bareLap'], last['bare'] = last['memory'], p.top, last['bare'], p.bare_top
        box.last = p.top
        try:
            name = signal.Signals(sig).name if sig else None
        except ValueError:
            name = 'SIG%d' % sig
        p.close()
        if p.waiting:
            self.line.send('a', struct.pack('>I', sum(len(x) for x in p.waiting)))
        self.program = None
        if broken or box.ran_over():
            self.drop()
        return {**last, 'rss': rss * 1024, 'rested': rested, 'end': end, 'code': code if end == 'exit' else None, 'signal': name if end == 'signal' else None,
                'stderr': base64.b64encode(p.err).decode(), 'stderrCut': p.err_all > len(p.err), **({'why': broken} if end == 'broken' else {})}

    def during(self, kind, content):
        """Orders while a program runs."""
        p = self.program
        if kind in 'il':      # somebody speaks with the program, so its next word goes on at once
            p.heard, p.hold = {}, {}
        if kind == 'i':
            if p.stdin is None or p.ended:
                self.line.send('a', struct.pack('>I', len(content)))
            else:
                p.feed(content)
                p.pour(self.line)
        elif kind == 'e':
            p.closing = True
            p.shut()
        elif kind == 'l':
            was = p.used()
            p.lap(json.loads(content))
            self.line.send('L', was)
        elif kind == 'u':
            self.line.send('U', p.used())
        elif kind == 'k':
            p.stop('stopped')

    def open(self, job):
        if job.get('v') != VERSION:
            raise Broken('the room is of another version than the server: run the setup again')
        if os.path.exists(HOME + '/measure') and 'flags' not in job:
            raise Broken('the room is set to measuring, so it takes no program of a visitor')
        if self.unfit:
            raise Broken('no group of its own with limits: ' + self.unfit)
        have = sorted(os.sched_getaffinity(0))
        self.cores = {have[int(i) % len(have)] for i in job.get('cores') or []}
        self.extra = [x for x in MEASURED if x in job.get('flags', [])] if os.path.exists(HOME + '/measure') else []
        self.talk = job.get('talk') is True
        self.files = {}
        for name, text in job['files'].items():
            if not NAME.match(name):
                raise Broken('a file with that name is not taken')
            self.files[name.encode()] = (0o644, text.encode())
        box = self.sandbox()
        self.line.send('r', {'v': VERSION, 'walls': box.walls, 'own': os.getuid(), 'base': box.base, 'cores': sorted(self.cores), **({'seen': box.seen, 'call': box.call} if self.talk else {})})

    def compile(self, job):
        words = []
        done = self.go({'outputBytes': 1 << 16, **job}, 1000, 1 << 14, words.append)
        words = b''.join(words)[:1 << 14]
        if done['end'] == 'exit' and done['code'] == 0:
            try:
                self.files = self.box.pack()
                self.box.seal()
                self.sealed = True
            except Leaves as e:
                self.drop()
                done.update(end='output', code=None)
                words += str(e).encode()
        done['text'] = base64.b64encode(words).decode()
        self.line.send('C', done)

    def again(self, blob):
        """Instead of compiling: the files that the compiler left in another room, for exactly the same text. A new sandbox gets them in the same way."""
        begun, self.files = time.monotonic(), unwrap(blob)
        box = self.sandbox()
        box.put(self.files)
        box.seal()
        self.sealed = True
        self.line.send('C', {'end': 'exit', 'code': 0, 'signal': None, 'cpuMs': 0, 'wallMs': round((time.monotonic() - begun) * 1000, 1), 'totalCpuMs': 0, 'memory': 0, 'text': '', 'stderr': '', 'stderrCut': False})

    def built(self):
        """The files the compiler left, as the warden took them out before any program ran. The warden's own copy: no program comes near it."""
        blob = wrap(self.files) if self.sealed else b''
        self.line.send('B', blob if len(blob) <= BUILT else b'')

    def run(self):
        try:
            groups()
        except OSError as e:
            self.unfit = str(e)
        opened = False
        while True:
            self.line.fill()
            for kind, content in self.line.frames():
                try:
                    if kind == 'o' and not opened:
                        opened = True
                        self.open(json.loads(content))
                    elif kind == 'c' and opened and not self.sealed:
                        self.compile(json.loads(content))
                    elif kind == 'g' and opened and not self.sealed:
                        self.again(content)
                    elif kind == 'b' and opened:
                        self.built()
                    elif kind == 's' and opened:
                        if not self.sealed:
                            self.sandbox().seal()
                            self.sealed = True
                        self.line.send('d', self.go(json.loads(content), 1001, 1 << 14, lambda got: self.line.send('w', got)))
                    elif kind in 'lu':
                        self.line.send(kind.upper(), {'cpuMs': 0, 'wallMs': 0, 'memory': 0})
                    elif kind == 'i':
                        self.line.send('a', struct.pack('>I', len(content)))
                    elif kind not in 'ek':
                        raise Broken('an order out of turn')
                except (Broken, OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as e:
                    stays = isinstance(e, Stays)
                    try:
                        self.drop()
                    except Stays:
                        stays = True
                    self.line.send('!', {'why': '%s: %s' % (type(e).__name__, e), **({'log': e.log} if getattr(e, 'log', None) else {})})
                    if stays:
                        raise SystemExit(1)


if __name__ == '__main__':
    signal.signal(signal.SIGPIPE, signal.SIG_IGN)
    try:
        Warden().run()
    except (BrokenPipeError, ConnectionResetError, KeyboardInterrupt):
        sys.exit(0)
