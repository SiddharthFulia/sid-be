// What the disk is made of, in words. Every path is written down here; nothing
// of it comes from a request. A path inside another one is taken off the outer
// one, so the groups never overlap (diskUsage.js).
//
//   kind    data    what people saved on the site
//           app     what the site runs on
//           go      can be deleted without harm
//           files   somebody has to look at it first
//           system  belongs to the server
//
//   care    what of it the settings can clean: ids of scripts/care.sh, services/care/items.js

import path from 'path';
import { DATA_DIR as EDITOR, LIMITS } from '../editor/config.js';
import { DATA_DIR as TOOLBOX, LIMITS as TOOLS } from '../toolbox/config.js';
import { DATA_DIR as ML } from '../ml/config.js';
import { DATA_DIR as ALGO } from '../algo/config.js';
import { DATA_DIR as JUDGE } from '../judge/config.js';

export function diskGroups({ app, home }) {
  const inApp = (...p) => path.posix.join(app, ...p);
  const inHome = (...p) => path.posix.join(home, ...p);
  return [
    { id: 'database', kind: 'data', label: 'Database', paths: ['sid.db', 'sid.db-wal', 'sid.db-shm'].map((f) => inApp('data', f)), note: 'Stays. Chats, games, jobs and 3D models are saved in it.' },
    { id: 'copies', kind: 'data', label: 'Copies of the database', paths: [inApp('data/copies')], note: 'Stays. The server makes one every night, keeps three and removes the oldest itself.' },
    { id: 'editor', kind: 'data', label: 'Video editor', paths: [EDITOR], note: `Stays. Exports go by themselves after ${LIMITS.renderKeepDays} days, projects nobody opens after ${LIMITS.keepDays}.` },
    { id: 'saved-videos', kind: 'data', label: 'Saved videos', paths: [inApp('data/edit-library'), inApp('data/realism-library')], note: 'Stays. Each one goes when it is deleted in its library.' },
    { id: 'combined', kind: 'data', label: 'Joined videos', paths: [inApp('data/combined-videos')], note: 'Stays. Each one goes when it is deleted on the site.' },
    { id: 'combine-uploads', care: ['join-uploads'], kind: 'data', label: 'Videos uploaded for joining', paths: [inApp('data/combine-uploads')], note: 'Stays. Nothing removes them after the joining. Clean takes those that are older than a day.' },
    { id: 'places', kind: 'data', label: '3D places', paths: [inApp('data/splat-cache')], note: 'Stays. The server cannot load these scenes again.' },
    { id: 'ytdl', kind: 'data', label: 'YouTube downloads', paths: [inApp('data/yt-downloads')], note: 'Stays. Each file goes by itself two days after its download.' },
    { id: 'toolbox', kind: 'data', label: 'Files of the tools', paths: [TOOLBOX], note: `Stays. Results go by themselves after ${TOOLS.resultHours} hours.` },
    { id: 'ml', kind: 'data', label: 'Machine learning', paths: [ML], note: 'Stays. Data sets, runs and trained models of visitors. They go by themselves when nobody uses them, and no copy is made of them.' },
    { id: 'algo', kind: 'data', label: 'Algorithms', paths: [ALGO], note: 'Stays. Stars, solved questions and runs of visitors. The oldest runs go by themselves. Two copies of all but the runs are in it.' },
    { id: 'judge', kind: 'data', label: 'Programs that wait for their turn', paths: [JUDGE], note: 'Stays. What visitors run on the algorithm pages. Everything in it goes by itself after an hour, and no copy is made of it.' },
    { id: 'data', kind: 'data', label: 'Other data of the site', paths: [inApp('data'), inApp('uploads'), inApp('public')], note: 'Stays. Pictures, faces and kept answers that the pages use.' },

    { id: 'app', kind: 'app', label: 'The app and its packages', paths: [inApp('node_modules'), app], note: 'Stays. The site runs from it.' },
    { id: 'python', kind: 'app', label: 'Python and its packages', paths: [inApp('python/venv'), inHome('.local/lib')], note: 'Stays. Face, object and text recognition run on it.' },
    { id: 'models', care: ['old-models'], kind: 'app', label: 'Downloaded models', paths: ['.cache/huggingface', '.cache/torch', '.insightface', '.paddleocr'].map((f) => inHome(f)), note: 'Stays. The picture analysis would have to load them again. Clean shows those the site does not name.' },
    { id: 'node', care: ['old-node'], kind: 'app', label: 'Node.js', paths: [inHome('.nvm')], note: 'Stays. The site runs on it. Versions that nothing uses any more can go with Clean.' },

    { id: 'pm2-logs', care: ['site-logs'], kind: 'go', label: 'Logs of the site', paths: [inHome('.pm2/logs')], note: 'Can be deleted, with Clean. Nothing shortens them by itself.' },
    { id: 'system-logs', care: ['journal', 'old-logs'], kind: 'go', label: 'Logs of the system', paths: ['/var/log'], note: 'Old ones can be deleted, with Clean. The last 200 MB of the journal stay.' },
    { id: 'caches', care: ['pip-cache', 'npm-cache', 'apt-cache'], kind: 'go', label: 'Caches', paths: [inHome('.npm'), inHome('.cache/pip'), inHome('.nvm/.cache'), inHome('.cache'), '/var/cache/apt'], note: 'Can be deleted, those of pip, npm and Ubuntu with Clean. Programs fill them again when they need them.' },

    { id: 'temp', kind: 'files', label: 'Temporary files', paths: ['/tmp', '/var/tmp'], note: 'Stays while a job runs. What an interrupted job left in /tmp goes with a restart of the server.' },
    { id: 'ollama', care: ['ollama'], kind: 'files', label: 'Ollama and its models', paths: [inHome('.ollama'), '/usr/share/ollama', '/usr/local/lib/ollama'], note: 'Look first. The site no longer uses it, so Clean can remove it if nothing else on the server does.' },
    { id: 'home', kind: 'files', label: 'Other files in the home folder', paths: [home], note: 'Look first. The site does not know what they are for. Home folder shows them by name, after the password, and can put them in a trash.' },

    { id: 'docker', care: ['docker-unused'], kind: 'system', label: 'Docker', paths: ['/var/lib/docker', '/var/lib/containerd'], note: 'Stays. Programs in containers keep their data here. Images that no container uses can go with Clean.' },
    { id: 'snap', care: ['old-snaps'], kind: 'system', label: 'Snap packages', paths: ['/var/lib/snapd', inHome('snap')], note: 'Stays. The system looks after them and keeps older versions too, which Clean removes.' },
    { id: 'swap', kind: 'system', label: 'Swap file', paths: ['/swapfile', '/swap.img'], note: 'Stays. The server uses it when memory is short.' },
    { id: 'kernels', care: ['old-packages'], kind: 'system', label: 'System kernels', paths: ['/boot', '/usr/lib/modules', '/usr/src'], note: 'Stays. The running one is needed, old ones can go with Clean.' },
    { id: 'programs', kind: 'system', label: 'System and programs', paths: ['/usr', '/opt'], note: 'Stays. Ubuntu and everything installed on it.' },
    { id: 'system', care: ['crash-dumps'], kind: 'system', label: 'Other system folders', paths: ['/'], note: 'Stays. Settings and data of the system.' },
  ];
}

// The names that may be shown, besides the paths of the groups. What somebody called
// a file is their own, so everything else is only counted.
export function openNames({ app, home }) {
  const inside = (folder, names) => names.split(' ').map((n) => path.posix.join(folder, n));
  return [
    ...inside('/', 'bin boot dev etc home lib lost+found media mnt opt root run sbin snap srv tmp usr var'),
    ...inside('/usr', 'bin include lib libexec local sbin share src'),
    ...inside('/etc', 'letsencrypt polkit-1 ssl ssl/private sudoers.d'),
    ...inside('/var', 'backups cache lib log spool tmp'),
    ...inside('/var/lib', 'apt containerd docker mysql polkit-1 postgresql private snapd'),
    ...inside('/var/cache', 'apt ldconfig private'),
    ...inside('/var/log', 'apt audit btmp journal nginx private syslog syslog.1'),
    ...inside('/var/spool', 'cron rsyslog'),
    ...inside(EDITOR, 'media projects renders'),
    ...inside(app, 'python/venv/bin python/venv/lib'),
    ...inside(home, '.local/lib .nvm/versions'),
    ...['sid-be', 'sid-be-consumer', 'sid-be-editor', 'sid-be-judge', 'face-service'].flatMap((n) => inside(path.posix.join(home, '.pm2/logs'), `${n}-out.log ${n}-error.log`)),
  ];
}

// Two more that no folder shows.
export const RESERVED = { id: 'reserved', kind: 'system', label: 'Held back by the file system', paths: [], note: 'Stays. The system keeps this room for emergencies.' };
export const UNASSIGNED = { id: 'unassigned', kind: 'rest', label: 'Not assigned', paths: [], note: 'Stays as it is: folders the site may not read, deleted files that a program still has open, and the file system itself.' };
