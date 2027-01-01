// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['dp-advanced'],
  call: {
    name: 'bestSkills',
    takes: {
      needs: { type: 'int[]', label: 'Each skill needs skill', min: -1, max: 999, least: 1, upTo: 1000, most: 9 },
      gain: { type: 'int[]', label: 'Gain of each skill', min: 0, max: 999, least: 1, upTo: 1000, most: 9 },
      points: { type: 'int', label: 'Points to spend', min: 0, max: 1000 },
    },
    gives: 'int',
    valid({ needs, gain }) {
      if (gain.length !== needs.length) return 'Both lists need one entry for each skill.'
      if (needs[0] !== -1) return 'Skill 0 needs no other skill, so its entry is -1.'
      const odd = needs.findIndex((p, i) => i && (p < 0 || p >= i))
      return odd > 0 ? `Skill ${odd} has to need a skill with a smaller number, 0 to ${odd - 1}.` : undefined
    },
  },
  examples: [
    { in: { needs: [-1, 0, 0, 1, 1, 2], gain: [3, 1, 6, 9, 7, 2], points: 4 }, out: 20, why: 'Learn 0, 1, 3 and 4, that is 3 + 1 + 9 + 7. Skill 1 gives almost nothing, but it opens the way to 3 and 4.' },
    { in: { needs: [-1, 0, 1, 2], gain: [1, 2, 1, 50], points: 3 }, out: 4, why: 'The strong skill 3 needs all three others first. That would take four points, so only the gains 1, 2 and 1 can be reached.' },
    { in: { needs: [-1, 0, 0, 0], gain: [5, 8, 2, 6], points: 3 }, out: 19, why: 'Skill 0 has to be there. Two points are left for the best two of the others, 8 and 6.' },
  ],
  cases: [
    { name: 'A single skill', in: { needs: [-1], gain: [999], points: 1 } },
    { name: 'No points at all', in: { needs: [-1, 0], gain: [7, 9], points: 0 } },
    { name: 'More points than skills', in: { needs: [-1, 0, 0, 1], gain: [2, 0, 5, 4], points: 1000 } },
    { name: 'One point goes to skill 0', in: { needs: [-1, 0, 0], gain: [1, 500, 999], points: 1 } },
    { name: 'The strong one hides at the far end', in: { needs: [-1, 0, 1, 2, 0, 0, 0], gain: [1, 1, 1, 90, 20, 20, 20], points: 4 } },
    { name: 'Three branches share the points', in: { needs: [-1, 0, 0, 0, 1, 2, 3], gain: [0, 4, 5, 6, 9, 3, 7], points: 5 } },
    { name: 'A weak skill opens two strong ones', in: { needs: [-1, 0, 0, 2, 2, 1, 1], gain: [5, 6, 0, 10, 10, 5, 5], points: 4 } },
    { name: 'All gains equal', in: { needs: [-1, 0, 1, 1, 0, 4], gain: [3, 3, 3, 3, 3, 3], points: 4 } },
    { name: 'Two long lines', in: { needs: [-1, 0, 0, 1, 2, 3, 4], gain: [2, 8, 1, 1, 9, 9, 9], points: 5 } },
  ],
  large: [100, 1000],
  random(r, n) {
    const count = n === undefined ? r.int(2, 9) : n, near = r.chance(0.5)
    return {
      needs: r.list(count, (i) => (i ? r.int(near ? Math.max(0, i - 3) : 0, i - 1) : -1)),
      gain: r.list(count, () => (r.chance(0.3) ? r.int(0, 2) : r.int(0, n === undefined ? 20 : 999))),
      points: n === undefined ? r.int(1, Math.min(5, count)) : r.int(count >> 2, count >> 1),
    }
  },
  worst: (n) => ({ needs: range(0, n).map((i) => (i ? 0 : -1)), gain: range(0, n).map((i) => (i * 37) % 100), points: n }),
  approaches: [{ code: { js: `
function bestSkills(needs, gain, points) {
  const n = needs.length, size = Array(n).fill(1);
  for (let v = n - 1; v > 0; v--) size[needs[v]] += size[v];
  const row = [0], place = [0], free = Array(n).fill(1);
  for (let v = 1; v < n; v++) {
    place[v] = free[needs[v]];
    free[needs[v]] += size[v];
    free[v] = place[v] + 1;
    row[place[v]] = v;                        //@ row
  }

  const best = Array.from({ length: n + 1 }, () => Array(points + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    const v = row[i], learn = best[i + 1], leap = best[i + size[v]];
    for (let j = 1; j <= points; j++) {
      best[i][j] = Math.max(gain[v] + learn[j - 1], leap[j]);   //@ fill
    }
  }
  return best[0][points];                     //@ end
}
` } }],
}
