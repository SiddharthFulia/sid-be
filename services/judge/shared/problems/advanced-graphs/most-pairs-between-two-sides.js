// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'hard',
  call: {
    name: 'mostRepairs',
    takes: {
      helpers: { type: 'int', label: 'Helpers', min: 1, max: 10000, most: 6 },
      devices: { type: 'int', label: 'Devices', min: 1, max: 10000, most: 6 },
      skills: { type: 'int[][]', label: 'Skills (helper, device)', min: 0, max: 9999, least: 0, upTo: 30000, most: 12 },
    },
    gives: 'int',
    valid({ helpers, devices, skills }) {
      if (skills.some((s) => s.length !== 2)) return 'Each skill needs a helper and a device, such as [0, 3].'
      const h = skills.find(([x]) => x >= helpers), d = skills.find(([, y]) => y >= devices)
      if (h) return `There is no helper ${h[0]}. The last one is ${helpers - 1}.`
      if (d) return `There is no device ${d[1]}. The last one is ${devices - 1}.`
      if (new Set(skills.map(([x, y]) => x * 65536 + y)).size < skills.length) return 'Each skill may be in the list once.'
    },
  },
  examples: [
    { in: { helpers: 5, devices: 5, skills: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 0], [3, 0], [4, 2], [4, 3], [4, 4]] }, out: 4, why: 'For example 0 repairs 1, 1 repairs 2, 2 repairs 0 and 4 repairs 3. All five is impossible: helpers 0 to 3 know only devices 0, 1 and 2.' },
    { in: { helpers: 3, devices: 2, skills: [[0, 1], [1, 1], [2, 1]] }, out: 1, why: 'All three know the same device, and one is enough for it.' },
    { in: { helpers: 3, devices: 4, skills: [[0, 3], [0, 0], [1, 3], [2, 0], [2, 2]] }, out: 3, why: 'Helper 1 has to take device 3, so helper 0 takes device 0 and helper 2 takes device 2.' },
  ],
  hidden: [
    { name: 'Nobody knows anything', in: { helpers: 2, devices: 3, skills: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One helper, one device', in: { helpers: 1, devices: 1, skills: [[0, 0]] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'All know the same two devices', in: { helpers: 4, devices: 4, skills: [[0, 1], [0, 2], [1, 1], [1, 2], [2, 1], [2, 2], [3, 1], [3, 2]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The last one makes all others move', in: { helpers: 6, devices: 6, skills: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [3, 3], [3, 4], [4, 4], [4, 5], [5, 0]] }, breaks: 'Code that lets one owner move, but no further.', catches: ['Gives everybody the first free device', 'Lets one owner move, but no further'] },
    { name: 'A wrong turn before the right one', in: { helpers: 5, devices: 6, skills: [[0, 0], [1, 1], [2, 2], [2, 5], [3, 1], [3, 0], [3, 2], [4, 2]] }, breaks: 'Code that gives everybody the first free device.', catches: ['Gives everybody the first free device'] },
    { name: 'A device has changed its owner', in: { helpers: 3, devices: 4, skills: [[0, 0], [0, 1], [0, 3], [1, 0], [2, 0]] }, breaks: 'Code that counts who can be used at all and takes the smaller side.', catches: ['Gives everybody the first free device', 'Counts who can be used at all and takes the smaller side'] },
    { name: 'More helpers than devices', in: { helpers: 6, devices: 3, skills: [[0, 0], [1, 0], [2, 1], [3, 0], [3, 1], [4, 2], [5, 2], [5, 1]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two separate groups', in: { helpers: 5, devices: 5, skills: [[0, 0], [0, 1], [1, 0], [2, 3], [2, 4], [3, 3], [4, 4], [4, 3]] }, breaks: 'Code that gives everybody the first free device.', catches: ['Gives everybody the first free device'] },
    { name: 'A chain in the other direction', in: { helpers: 5, devices: 5, skills: [[4, 4], [4, 3], [3, 3], [3, 2], [2, 2], [2, 1], [1, 4], [0, 1], [0, 0]] }, breaks: 'Code that begins with those who know the fewest devices.', catches: ['Gives everybody the first free device', 'Lets one owner move, but no further', 'Begins with those who know the fewest devices'] },
    { name: 'Whoever knows few is not first', in: { helpers: 4, devices: 6, skills: [[2, 2], [1, 3], [3, 2], [0, 2], [0, 1], [2, 0], [3, 0], [1, 4]] }, breaks: 'Code that lets those with the fewest devices take theirs first.', catches: ['Gives everybody the first free device', 'Begins with those who know the fewest devices'] },
    { name: 'Random, size 10,000', size: 10000, make: 'random', breaks: 'Ways that are right but too slow. “Try every choice, one helper after the other” does not get through here.', catches: ['try-every-choice', 'Gives everybody the first free device', 'Lets one owner move, but no further', 'Counts who can be used at all and takes the smaller side', 'Begins with those who know the fewest devices'], near: ['move-others-along-a-chain: java'] },
    { name: 'Hardest, size 10,000', size: 10000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every choice, one helper after the other” does not get through here.', catches: ['try-every-choice', 'Gives everybody the first free device', 'Lets one owner move, but no further'] },
  ],
  random(r, n) {
    const helpers = n || r.int(1, 6), devices = n || r.int(1, 6), most = n ? 3 * n : Math.min(12, helpers * devices), used = new Map()
    const add = (h, d) => used.set(h * devices + d, [h, d])
    for (let tries = n ? most : r.int(1, most); tries > 0; tries--) add(r.int(0, helpers - 1), r.chance(0.3) ? r.int(0, Math.floor(devices / 3)) : r.int(0, devices - 1))
    while (n && used.size < most) add(r.int(0, helpers - 1), r.int(0, devices - 1))
    return { helpers, devices, skills: r.shuffle([...used.values()]) }
  },
  worst(n) {
    const skills = [], k = Math.max(1, n >> 2)
    for (let i = 0; i < k; i++) { skills.push([i, i]); if (i + 1 < k) skills.push([i, i + 1]) }
    for (let i = k; i < 2 * k; i++) skills.push([i, 0])
    for (let at = 2 * k, long = 1; at + long < n; at += long + 1, long++) {
      for (let i = 0; i < long; i++) skills.push([at + i, at + i], [at + i, at + i + 1])
      skills.push([at + long, at])
    }
    return { helpers: n, devices: n, skills }
  },
  approaches: [{ code: { js: `
function mostRepairs(helpers, devices, skills) {
  const can = Array.from({ length: helpers }, () => []);
  for (const [helper, device] of skills) can[helper].push(device);
  const ownerOf = Array(devices).fill(-1), deviceOf = Array(helpers).fill(-1);
  const knowsFree = (helper) => can[helper].some((device) => ownerOf[device] < 0);
  let pairs = 0;
  while (true) {                               //@ begin
    const level = deviceOf.map((device) => (device < 0 ? 0 : -1));   //@ level
    const starts = [...level.keys()].filter((helper) => level[helper] === 0);
    let ring = starts;
    while (ring.length > 0 && !ring.some(knowsFree)) {
      const wider = [];
      for (const helper of ring) {
        for (const device of can[helper]) {
          const owner = ownerOf[device];
          if (level[owner] >= 0) continue;
          level[owner] = level[helper] + 1;    //@ further
          wider.push(owner);
        }
      }
      ring = wider;
    }
    if (ring.length === 0) return pairs;       //@ end

    const turn = Array(helpers).fill(0);
    for (const start of starts) {
      const path = [start];
      while (path.length > 0) {
        const helper = path.at(-1);
        if (turn[helper] === can[helper].length) {   //@ fail
          path.pop();                          //@ fail
          continue;
        }
        const owner = ownerOf[can[helper][turn[helper]++]];
        if (owner < 0) {
          for (const one of path) {            //@ use
            deviceOf[one] = can[one][turn[one] - 1];   //@ use
            ownerOf[deviceOf[one]] = one;      //@ use
          }
          pairs++;
          break;
        }
        if (level[owner] === level[helper] + 1) path.push(owner);
      }
    }
  }
}
` } }],
}
