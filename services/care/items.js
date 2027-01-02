// What the owner can clean from the settings. The ids are those of scripts/care.sh, which has the
// paths and decides what goes; here are only the words. A test holds the two lists together.
//
//   measured   the folders whose size the measurement of the whole disk knows (services/admin/diskUsage.js);
//              the script says the size of all others itself
//   command    what to type over SSH when the site has no administrator rights

export const ITEMS = [
  { id: 'pip-cache', label: 'Cache of pip', measured: ['.cache/pip'] },
  { id: 'npm-cache', label: 'Cache of npm', measured: ['.npm/_cacache', '.nvm/.cache'] },
  { id: 'apt-cache', label: 'Downloaded packages of Ubuntu', command: 'sudo apt-get clean' },
  { id: 'journal', label: 'Journal of the system, down to 200 MB', command: 'sudo journalctl --rotate && sudo journalctl --vacuum-size=200M' },
  { id: 'old-logs', label: 'Old logs of the system', command: "sudo find /var/log -xdev -type f \\( -name '*.gz' -o -name '*.[0-9]' \\) ! -path '/var/log/journal/*' -delete" },
  { id: 'site-logs', label: 'Logs of the site' },
  { id: 'join-uploads', label: 'Videos uploaded for joining, older than a day' },
  { id: 'ollama', label: 'Ollama and its models', command: 'sudo systemctl disable --now ollama && sudo rm -rf /usr/share/ollama /usr/local/lib/ollama /usr/local/bin/ollama /etc/systemd/system/ollama.service && rm -rf ~/.ollama && sudo systemctl daemon-reload && sudo userdel ollama' },
  { id: 'old-snaps', label: 'Old versions of snap packages', command: "snap list --all | awk '/disabled/ {print $1, $3}' | while read -r name rev; do sudo snap remove \"$name\" --revision=\"$rev\"; done" },
  { id: 'docker-unused', label: 'Docker images that no container uses' },
  { id: 'old-node', label: 'Old versions of Node.js' },
  { id: 'old-packages', label: 'Packages and kernels Ubuntu no longer needs' },
  { id: 'crash-dumps', label: 'Reports of crashed programs' },
  { id: 'old-models', label: 'Downloaded models the site does not name' },
];
export const PROGRAMS = ['sid-be', 'sid-be-consumer', 'sid-be-editor', 'sid-be-judge', 'face-service'];
